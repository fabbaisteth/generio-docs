---
sidebar_position: 12
---

# List all available templates

This endpoint returns a list of all available templates. Templates are used to create new flows. Each template includes details that help understanding what the created flow is used for (description), how it can be configured (parameters), what it excepts as input (input types), and what it will provide as output (output types).

## Endpoint

<span className="http-method http-method-get">GET</span> <code>https://flows.generio.ai/templates</code>

## Code Examples

Copy and run these examples in your terminal or code editor.Make sure to replace `YOUR_TOKEN` with your actual authentication token.

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

<Tabs>
<TabItem value="curl" label="cURL">


```bash
curl -X GET "https://flows.generio.ai/templates" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json"
```

</TabItem>

<TabItem value="shell_wget" label="wget">

```wget
wget --header="Authorization: Bearer YOUR_TOKEN" \
  "https://flows.generio.ai/templates" -O -
```

</TabItem>

<TabItem value="python" label="Python">

```python
import requests

url = "https://flows.generio.ai/templates"
headers = {
    "Authorization": "Bearer YOUR_TOKEN",
    "Content-Type": "application/json"
}
response = requests.get(url, headers=headers)

print(response.json())
```

</TabItem>

<TabItem value="javascript" label="JavaScript">

```javascript
const url = "https://flows.generio.ai/templates";
fetch(url, {
  method: "GET",
  headers: {
    "Authorization": "Bearer YOUR_TOKEN",
    "Content-Type": "application/json"
  }
})
  .then(response => response.json())
  .then(data => console.log(data))
  .catch(error => console.error("Error:", error));
```

</TabItem>

<TabItem value="php_curl" label="PHP">

```php
<?php

$url = "https://flows.generio.ai/templates";

$ch = curl_init($url);
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_HTTPHEADER, [
    "Authorization: Bearer YOUR_TOKEN"
]);

$response = curl_exec($ch);
curl_close($ch);

$result = json_decode($response, true);
print_r($result);
```

</TabItem>
</Tabs>

