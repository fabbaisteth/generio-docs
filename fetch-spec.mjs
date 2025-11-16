import fs from 'node:fs/promises';
import path from 'node:path';
import https from 'node:https';
import $RefParser from 'json-schema-ref-parser';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import sampler from 'openapi-sampler';
import OpenAPISnippet from 'openapi-snippet';

const OPENAPI_URL = process.env.OPENAPI_URL || 'https://flows.generio.ai/openapi.json';
const OUT_DIR = 'static/openapi';
const DOCS_DIR = 'docs/flow_endpoints';
const RAW = path.join(OUT_DIR, 'flows.raw.json');
const CANON = path.join(OUT_DIR, 'flows.canon.json');               // resolved $refs, cleaned
const WITH_SAMPLES = path.join(OUT_DIR, 'flows.with-samples.json'); // x-codeSamples + example bodies

const TARGETS = ['curl', 'shell_wget', 'javascript_xhr', 'python_requests', 'php_curl'];

function fetch(url) {
    return new Promise((resolve, reject) => {
        https.get(url, (res) => {
            if (res.statusCode !== 200) {
                reject(new Error(`http ${res.statusCode} for ${url}`));
                res.resume();
                return;
            }
            let data = '';
            res.setEncoding('utf8');
            res.on('data', (c) => (data += c));
            res.on('end', () => resolve(data));
        }).on('error', reject);
    });
}

// minimal cleanup: ensure servers + bearer scheme exist
function normalize(spec) {
    spec.openapi ||= spec.swagger || '3.0.3';
    spec.info ||= { title: 'api', version: '0.0.0' };
    spec.servers ||= [{ url: process.env.PUBLIC_API_BASE || spec.servers?.[0]?.url || 'https://flows.generio.ai' }];
    spec.components ||= {};
    spec.components.securitySchemes ||= {};
    if (!spec.components.securitySchemes.bearerAuth) {
        spec.components.securitySchemes.bearerAuth = { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' };
        spec.security = [{ bearerAuth: [] }];
    }
    return spec;
}

// inject x-codeSamples for redoc
function injectCodeSamples(spec) {
    for (const [p, item] of Object.entries(spec.paths || {})) {
        for (const [m, op] of Object.entries(item)) {
            if (!['get', 'post', 'put', 'patch', 'delete'].includes(m)) continue;
            try {
                const { snippets } = OpenAPISnippet.getSnippets({ spec, path: p, method: m }, TARGETS);
                op['x-codeSamples'] = snippets.map(s => ({
                    lang: s.id,
                    label: s.title,
                    source: s.content
                }));
            } catch {
                // op may be incomplete; ignore
            }
        }
    }
}

// generate markdown file name from path and method
function getMarkdownFileName(pathStr, method) {
    // Remove leading slash and convert to filename
    let name = pathStr.replace(/^\//, '').replace(/\//g, '-');
    // Replace path parameters like {flow_id} with underscore
    name = name.replace(/\{(\w+)\}/g, '_$1');
    // If name is empty or just method, use a default
    if (!name || name === method) {
        name = method === 'get' ? 'index' : method;
    }
    // Add method prefix if needed for clarity
    const methodPrefix = method === 'get' ? '' : `${method}-`;
    return `${methodPrefix}${name}.md`;
}

// format schema property for display
function formatSchemaProperty(prop, schema, indent = 0) {
    const prefix = '  '.repeat(indent);
    let result = '';

    if (schema.type === 'object' && schema.properties) {
        result += `${prefix}- **${prop}** (object)`;
        if (schema.description) result += `: ${schema.description}`;
        result += '\n';
        for (const [key, value] of Object.entries(schema.properties)) {
            result += formatSchemaProperty(key, value, indent + 1);
        }
    } else if (schema.type === 'array' && schema.items) {
        result += `${prefix}- **${prop}** (array)`;
        if (schema.description) result += `: ${schema.description}`;
        result += '\n';
        result += formatSchemaProperty('items', schema.items, indent + 1);
    } else {
        result += `${prefix}- **${prop}** (${schema.type || 'any'})`;
        if (schema.description) result += `: ${schema.description}`;
        if (schema.format) result += ` (${schema.format})`;
        result += '\n';
    }

    return result;
}

// Escape curly braces in text for MDX to prevent JSX interpretation
function escapeCurlyBracesForMDX(text) {
    if (!text) return text;
    // Escape {param} patterns: {param} -> {'{'}param{'}'}
    return text.replace(/\{(\w+)\}/g, "{'{'}$1{'}'}");
}

// Get CSS class for HTTP method
function getMethodClass(method) {
    const methodUpper = method.toUpperCase();
    return `http-method http-method-${methodUpper.toLowerCase()}`;
}

// generate markdown documentation for an endpoint
function generateEndpointMarkdown(spec, pathStr, method, operation, sidebarPosition = 1) {
    const baseUrl = spec.servers?.[0]?.url || 'https://flows.generio.ai';
    // Use pathStr directly - it already has the parameter names in curly braces (e.g., {flow_id})
    const fullUrl = `${baseUrl}${pathStr}`;
    const methodUpper = method.toUpperCase();
    const methodClass = getMethodClass(methodUpper);

    let md = `---
sidebar_position: ${sidebarPosition}
---

# ${operation.summary || `${methodUpper} ${pathStr}`}

${escapeCurlyBracesForMDX(operation.description || '')}

## Endpoint

<span className="${methodClass}">${methodUpper}</span> <code>${fullUrl}</code>

`;

    // Parameters
    if (operation.parameters && operation.parameters.length > 0) {
        md += `## Parameters

`;
        for (const param of operation.parameters) {
            const required = param.required ? ' **(required)**' : ' (optional)';
            md += `### ${param.name}${required}

${param.description || ''}

- **Location**: ${param.in}
- **Type**: ${param.schema?.type || 'string'}
`;
            if (param.schema?.enum) {
                md += `- **Allowed values**: ${param.schema.enum.join(', ')}\n`;
            }
            if (param.example !== undefined) {
                md += `- **Example**: \`${param.example}\`\n`;
            }
            if (param.schema?.default !== undefined) {
                md += `- **Default**: \`${param.schema.default}\`\n`;
            }
            md += '\n';
        }
    }

    // Request Body
    if (operation.requestBody) {
        md += `## Request Body

`;
        const jsonContent = operation.requestBody.content?.['application/json'];
        if (jsonContent) {
            if (jsonContent.schema || jsonContent.example) {
                // Stringify JSON with 2-space indentation
                const jsonString = JSON.stringify(jsonContent.example, null, 2);
                // Split into lines for line-by-line processing
                const jsonLines = jsonString.split('\n');
                // Process each line (you can modify lines here)
                const processedLines = jsonLines.map((line, index) => {
                    // Example: keep first and last lines normal, indent middle lines
                    if (index === 0 || index === jsonLines.length - 1) {
                        return line;
                    }
                    // Add extra indentation to middle lines
                    return `    ${line}`;
                });
                // Join back together
                const finalJson = processedLines.join('\n');

                // Build code block separately to avoid template indentation affecting rendering
                md += '### Schema\n\n';
                md += '```json\n';
                md += finalJson + '\n';
                md += '```\n\n';
                if (jsonContent.schema.properties) {
                    for (const [key, value] of Object.entries(jsonContent.schema.properties)) {
                        md += formatSchemaProperty(key, value);
                    }
                }
                md += '\n';
            }
        }
    }

    // Code Examples
    md += `## Code Examples

Copy and run these examples in your terminal or code editor. Make sure to replace \`YOUR_TOKEN\` with your actual authentication token.

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

<Tabs>
`;

    if (operation['x-codeSamples'] && operation['x-codeSamples'].length > 0) {
        for (const sample of operation['x-codeSamples']) {
            const langMap = {
                'curl': 'bash',
                'shell_wget': 'wget',
                'javascript_xhr': 'javascript',
                'python_requests': 'python',
                'php_curl': 'php',
            };
            const lang = langMap[sample.lang] || sample.lang;

            // Enhance code samples to be more runnable
            let enhancedSource = sample.source;

            // For curl/wget, ensure token placeholder is clear
            if (sample.lang === 'curl' || sample.lang === 'shell_wget') {
                enhancedSource = enhancedSource.replace(/Bearer\s+[^\s'"]+/g, 'Bearer YOUR_TOKEN');
            }

            // For JavaScript, add comment about token
            if (sample.lang === 'javascript_xhr') {
                if (!enhancedSource.includes('YOUR_TOKEN') && !enhancedSource.includes('token')) {
                    enhancedSource = enhancedSource.replace(
                        /xhr\.setRequestHeader\(['"]Authorization['"],\s*['"][^'"]+['"]\)/,
                        "xhr.setRequestHeader('Authorization', 'Bearer YOUR_TOKEN')"
                    );
                }
            }

            // For Python, ensure token placeholder
            if (sample.lang === 'python_requests') {
                enhancedSource = enhancedSource.replace(/headers\s*=\s*\{[^}]*['"]Authorization['"]:\s*['"][^'"]+['"][^}]*\}/s,
                    "headers = {\n    'Authorization': 'Bearer YOUR_TOKEN'\n}");
            }

            // For PHP, ensure token placeholder
            if (sample.lang === 'php_curl') {
                enhancedSource = enhancedSource.replace(/['"]Authorization:\s*Bearer\s+[^'"]+['"]/g,
                    '"Authorization: Bearer YOUR_TOKEN"');
                enhancedSource = enhancedSource.replace(/Bearer\s+[^\s'"]+/g, 'Bearer YOUR_TOKEN');
            }

            md += `<TabItem value="${sample.lang}" label="${sample.label || sample.lang}">

\`\`\`${lang}
${enhancedSource}
\`\`\`

</TabItem>
`;
        }
    } else {
        // Generate basic code examples if x-codeSamples are missing
        const curlCode = `curl -X ${methodUpper} "${fullUrl}" \\
  -H "Authorization: Bearer YOUR_TOKEN" \\
  -H "Content-Type: application/json"${operation.requestBody ? ` \\
  -d '${JSON.stringify(operation.requestBody.content?.['application/json']?.example || {}, null, 2)}'` : ''}`;

        // Generate wget code example
        const wgetCode = operation.requestBody
            ? `wget --method=${methodUpper} \\
  --header="Authorization: Bearer YOUR_TOKEN" \\
  --header="Content-Type: application/json" \\
  --body-data='${JSON.stringify(operation.requestBody.content?.['application/json']?.example || {}, null, 2)}' \\
  "${fullUrl}" -O -`
            : `wget --header="Authorization: Bearer YOUR_TOKEN" \\
  "${fullUrl}" -O -`;

        const pythonCode = `import requests

url = "${fullUrl}"
headers = {
    "Authorization": "Bearer YOUR_TOKEN",
    "Content-Type": "application/json"
}
${operation.requestBody ? `payload = ${JSON.stringify(operation.requestBody.content?.['application/json']?.example || {}, null, 2)}

response = requests.${method}(${method === 'get' ? 'url, headers=headers' : 'url, json=payload, headers=headers'})` : `response = requests.${method}(${method === 'get' ? 'url, headers=headers' : 'url, headers=headers'})`}

print(response.json())`;

        const jsCode = `const url = "${fullUrl}";
${operation.requestBody ? `const payload = ${JSON.stringify(operation.requestBody.content?.['application/json']?.example || {}, null, 2)};

` : ''}fetch(url, {
  method: "${methodUpper}",
  headers: {
    "Authorization": "Bearer YOUR_TOKEN",
    "Content-Type": "application/json"
  }${operation.requestBody ? `,
  body: JSON.stringify(payload)` : ''}
})
  .then(response => response.json())
  .then(data => console.log(data))
  .catch(error => console.error("Error:", error));`;

        // Generate PHP cURL code example
        const jsonPayload = operation.requestBody
            ? JSON.stringify(operation.requestBody.content?.['application/json']?.example || {}, null, 2)
            : '';
        // Format JSON payload for PHP heredoc (indent each line)
        const formattedJsonPayload = jsonPayload
            ? jsonPayload.split('\n').map(line => '    ' + line).join('\n')
            : '';
        const phpCurlCode = operation.requestBody
            ? `<?php

$url = "${fullUrl}";
$jsonData = <<<'JSON'
${formattedJsonPayload}
JSON;
$data = json_decode($jsonData, true);

$ch = curl_init($url);
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_CUSTOMREQUEST, "${methodUpper}");
curl_setopt($ch, CURLOPT_HTTPHEADER, [
    "Authorization: Bearer YOUR_TOKEN",
    "Content-Type: application/json"
]);
curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($data));

$response = curl_exec($ch);
curl_close($ch);

$result = json_decode($response, true);
print_r($result);`
            : `<?php

$url = "${fullUrl}";

$ch = curl_init($url);
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_HTTPHEADER, [
    "Authorization: Bearer YOUR_TOKEN"
]);

$response = curl_exec($ch);
curl_close($ch);

$result = json_decode($response, true);
print_r($result);`;

        md += `<TabItem value="curl" label="cURL">


\`\`\`bash
${curlCode}
\`\`\`

</TabItem>

<TabItem value="shell_wget" label="wget">

\`\`\`wget
${wgetCode}
\`\`\`

</TabItem>

<TabItem value="python" label="Python">

\`\`\`python
${pythonCode}
\`\`\`

</TabItem>

<TabItem value="javascript" label="JavaScript">

\`\`\`javascript
${jsCode}
\`\`\`

</TabItem>

<TabItem value="php_curl" label="PHP">

\`\`\`php
${phpCurlCode}
\`\`\`

</TabItem>
`;
    }

    md += `</Tabs>

`;

    return md;
}

// generate markdown files for all endpoints
async function generateMarkdownDocs(spec) {
    await fs.mkdir(DOCS_DIR, { recursive: true });

    // Collect all endpoints with their metadata
    const endpoints = [];
    for (const [pathStr, pathItem] of Object.entries(spec.paths || {})) {
        for (const [method, operation] of Object.entries(pathItem)) {
            if (!['get', 'post', 'put', 'patch', 'delete'].includes(method)) continue;

            const tag = (operation.tags && operation.tags[0]) || 'default';
            const pathDepth = (pathStr.match(/\//g) || []).length;

            endpoints.push({
                pathStr,
                method,
                operation,
                tag,
                pathDepth,
                fileName: getMarkdownFileName(pathStr, method)
            });
        }
    }

    // Sort endpoints hierarchically:
    // 1. By tag (alphabetically)
    // 2. By path depth (shallow to deep)
    // 3. By path string (alphabetically)
    // 4. By HTTP method order (GET, POST, PATCH, DELETE)
    const methodOrder = { 'get': 1, 'post': 2, 'put': 3, 'patch': 4, 'delete': 5 };
    endpoints.sort((a, b) => {
        if (a.tag !== b.tag) return a.tag.localeCompare(b.tag);
        if (a.pathDepth !== b.pathDepth) return a.pathDepth - b.pathDepth;
        if (a.pathStr !== b.pathStr) return a.pathStr.localeCompare(b.pathStr);
        return (methodOrder[a.method] || 99) - (methodOrder[b.method] || 99);
    });

    // Assign sidebar positions hierarchically (incrementing for each endpoint)
    let globalPosition = 1;
    for (const endpoint of endpoints) {
        endpoint.sidebarPosition = globalPosition++;
    }

    // Generate markdown files with assigned positions
    const generatedFiles = [];
    for (const endpoint of endpoints) {
        const filePath = path.join(DOCS_DIR, endpoint.fileName);
        const markdown = generateEndpointMarkdown(spec, endpoint.pathStr, endpoint.method, endpoint.operation, endpoint.sidebarPosition);
        await fs.writeFile(filePath, markdown);
        generatedFiles.push(filePath);
    }

    return generatedFiles;
}

(async () => {
    await fs.mkdir(OUT_DIR, { recursive: true });

    const rawTxt = await fetch(OPENAPI_URL);
    await fs.writeFile(RAW, rawTxt);

    // parse + deref
    const raw = JSON.parse(rawTxt);
    const deref = await $RefParser.dereference(raw, { dereference: { circular: 'ignore' } });
    const spec = normalize(deref);

    // validate (best-effort)
    try {
        const ajv = new Ajv({ strict: false, allErrors: true });
        addFormats(ajv);
        // note: full oas validation would use openapi-schema-validator; keeping it light
    } catch { /* nbd */ }

    injectCodeSamples(spec);
    await fs.writeFile(WITH_SAMPLES, JSON.stringify(spec, null, 2));

    // Generate markdown documentation files
    const markdownFiles = await generateMarkdownDocs(spec);

    console.log('ok:', { RAW, CANON, WITH_SAMPLES, markdownFiles: markdownFiles.length });
})().catch((e) => {
    console.error('build failed:', e);
    process.exit(1);
});
