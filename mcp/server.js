import { readFileSync } from "node:fs";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { solveLayout } from "../core/layout.js";

const schema = JSON.parse(readFileSync(new URL("../api/solveLayout.json", import.meta.url), "utf8"));
const { input, output, ...definitions } = schema.definitions;
const tool = {
  name: "solve_layout",
  description: "Count legal layouts for a 3×3 board and compare up to two. Get a reason and a tightening suggestion.",
  inputSchema: { $schema: schema.$schema, ...input, definitions },
  outputSchema: { $schema: schema.$schema, ...output, definitions },
  annotations: { readOnlyHint: true, openWorldHint: false },
};

const server = new Server({ name: "two-ways-to-build-it", version: "1.0.0" }, {
  capabilities: { tools: {} },
});

server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: [tool] }));

server.setRequestHandler(CallToolRequestSchema, ({ params }) => {
  try {
    if (params.name !== tool.name) throw new TypeError(`Unknown tool: ${params.name}`);
    const args = params.arguments ?? {};
    if (Object.keys(args).some((key) => !Object.hasOwn(input.properties, key))) {
      throw new TypeError("Expected constraints, with optional focusIndex and version.");
    }
    const result = solveLayout(args.constraints, args.focusIndex, args.version);
    return {
      structuredContent: result,
      content: [{ type: "text", text: JSON.stringify(result) }],
    };
  } catch (error) {
    if (!(error instanceof TypeError || error instanceof RangeError)) throw error;
    return { isError: true, content: [{ type: "text", text: error.message }] };
  }
});

await server.connect(new StdioServerTransport());
