import { at, visitor, until, ok, finish } from '../../../scripts/browser.mjs';
import { buildSchema, graphql } from '../../../work/graphiql/holm-wrapper/node_modules/graphql/index.mjs';

const app = 'graphiql';
const page = await visitor(app);
const endpoint = at(app, '/test-graphql-endpoint');
const schema = buildSchema('type Query { status: String! }');
const requests = [];
await page.context().addCookies([{ name: 'fixture_cookie', value: 'test-only', url: at(app) }]);
await page.route(at(app, '/endpoint.json'), route => route.fulfill({ json: { endpoint } }));
await page.route(endpoint, async route => {
  const request = route.request();
  requests.push({ method: request.method(), headers: await request.allHeaders() });
  if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { Allow: 'POST' } });
  const { query, variables, operationName } = request.postDataJSON();
  return route.fulfill({ json: await graphql({
    schema, source: query, variableValues: variables, operationName, rootValue: { status: 'Test fixture answered' },
  }) });
});
const avatar = page.getByRole('button', { name: 'Account menu', exact: true });
const operation = name => page.locator('.graphiql-top-bar').getByText(name, { exact: true });

await page.goto(at(app));
await operation('ReadingRoom').waitFor();
await page.getByRole('button', { name: 'Run operation', exact: true }).click();
const result = page.locator('.graphiql-response-pane');
await until(async () => /Juniper\s+Lake/.test(await result.innerText()), 'a configured endpoint does not replace the local demo at startup');
ok(requests.length === 0, 'no endpoint request before explicit consent');
await avatar.click();
await page.getByRole('button', { name: 'Connect to endpoint', exact: true }).click();
await until(() => requests.some(request => request.method === 'POST'), 'connecting starts schema introspection');
const query = page.locator('.graphiql-query-editor .view-lines');
await query.click();
await page.keyboard.press('ControlOrMeta+A');
await page.keyboard.insertText('query TestStatus { status }');
await operation('TestStatus').waitFor();
await page.getByRole('button', { name: 'Run operation', exact: true }).click();
await until(async () => /Test\s+fixture\s+answered/.test(await result.innerText()), 'the configured endpoint supplies the operation result');
ok(requests.every(({ headers }) => !headers.cookie), 'browser cookies are not sent to the endpoint');

await avatar.click();
await page.getByRole('button', { name: 'Disconnect (return to demo)', exact: true }).click();
const count = requests.length;
await operation('ReadingRoom').waitFor();
await page.getByRole('button', { name: 'Run operation', exact: true }).click();
await until(async () => /Juniper\s+Lake/.test(await result.innerText()), 'disconnect restores the local demo');
ok(requests.length === count, 'disconnect stops endpoint requests');
await finish();
