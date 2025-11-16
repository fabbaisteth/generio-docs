---
sidebar_position: 1
---

# Authenticate



## Endpoint

<span className="http-method http-method-post">POST</span> <code>https://flows.generio.ai/authentication</code>

## Request Body

### Schema

```json
{
      "email": "string",
      "password": "string"
}
```

- **email** (string): Email address of the user
- **password** (string): Password of the user

## Code Examples

Copy and run these examples in your terminal or code editor.Make sure to replace `YOUR_TOKEN` with your actual authentication token.

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

<Tabs>
<TabItem value="curl" label="cURL">


```bash
curl -X POST "https://flows.generio.ai/authentication" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
  "email": "string",
  "password": "string"
}'
```

</TabItem>

<TabItem value="shell_wget" label="wget">

```wget
wget --method=POST \
  --header="Authorization: Bearer YOUR_TOKEN" \
  --header="Content-Type: application/json" \
  --body-data='{
  "email": "string",
  "password": "string"
}' \
  "https://flows.generio.ai/authentication" -O -
```

</TabItem>

<TabItem value="python" label="Python">

```python
import requests

url = "https://flows.generio.ai/authentication"
headers = {
    "Authorization": "Bearer YOUR_TOKEN",
    "Content-Type": "application/json"
}
payload = {
  "email": "string",
  "password": "string"
}

response = requests.post(url, json=payload, headers=headers)

print(response.json())
```

</TabItem>

<TabItem value="javascript" label="JavaScript">

```javascript
const url = "https://flows.generio.ai/authentication";
const payload = {
  "email": "string",
  "password": "string"
};

fetch(url, {
  method: "POST",
  headers: {
    "Authorization": "Bearer YOUR_TOKEN",
    "Content-Type": "application/json"
  },
  body: JSON.stringify(payload)
})
  .then(response => response.json())
  .then(data => console.log(data))
  .catch(error => console.error("Error:", error));
```

</TabItem>

<TabItem value="php_curl" label="PHP">

```php
<?php

$url = "https://flows.generio.ai/authentication";
$jsonData = <<<'JSON'
    {
      "email": "string",
      "password": "string"
    }
JSON;
$data = json_decode($jsonData, true);

$ch = curl_init($url);
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_CUSTOMREQUEST, "POST");
curl_setopt($ch, CURLOPT_HTTPHEADER, [
    "Authorization: Bearer YOUR_TOKEN",
    "Content-Type: application/json"
]);
curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($data));

$response = curl_exec($ch);
curl_close($ch);

$result = json_decode($response, true);
print_r($result);
```

</TabItem>
</Tabs>

