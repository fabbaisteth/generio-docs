---
sidebar_position: 2
---

# List all created flows

This endpoint provides an overview of all created flows. For each flow, it gives details about the used template, the configured parameters, the status, and current progress. The `sort_by` parameter allows to sort the flows by one of the fields: status, progress, created_at, started_at, finished_at. The `filter_by` parameter allows to filter the fields returned in each flow summary. If not provided, all fields are returned.

## Endpoint

<span className="http-method http-method-get">GET</span> <code>https://flows.generio.ai/flows</code>

## Parameters

### sort_by (optional)

Sort flows by one of: status, progress, created_at, started_at, finished_at

- **Location**: query
- **Type**: string
- **Example**: `created_at`
- **Default**: `created_at`

### filter_by (optional)

Filter flows by their status to include only flows that have a certain status. Value must be one of: created, running, aborted, completed, failed. If not provided, all flows are returned.

- **Location**: query
- **Type**: string
- **Example**: `string`

## Code Examples

Copy and run these examples in your terminal or code editor.Make sure to replace `YOUR_TOKEN` with your actual authentication token.

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

<Tabs>
<TabItem value="curl" label="cURL">


```bash
curl -X GET "https://flows.generio.ai/flows" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json"
```

</TabItem>

<TabItem value="shell_wget" label="wget">

```wget
wget --header="Authorization: Bearer YOUR_TOKEN" \
  "https://flows.generio.ai/flows" -O -
```

</TabItem>

<TabItem value="python" label="Python">

```python
import requests

url = "https://flows.generio.ai/flows"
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
const url = "https://flows.generio.ai/flows";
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

$url = "https://flows.generio.ai/flows";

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

