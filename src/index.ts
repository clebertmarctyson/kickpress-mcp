#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { execSync } from "node:child_process";

// eslint-disable-next-line @typescript-eslint/no-deprecated
const server = new Server(
  { name: "kickpress", version: "1.0.0" },
  { capabilities: { tools: {} } },
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "init_project",
      description: "Scaffold a new Express.js project",
      inputSchema: {
        type: "object" as const,
        properties: {
          name: { type: "string", description: "Project name" },
          template: {
            type: "string",
            enum: ["api", "web", "cli", "npm"],
            description: "Project template",
          },
          database: {
            type: "string",
            enum: ["sqlite", "postgresql", "mysql", "mongodb", "none"],
            description: "Database provider",
          },
          typescript: {
            type: "boolean",
            description: "Enable TypeScript (default: true)",
          },
          packageManager: {
            type: "string",
            enum: ["pnpm", "npm", "yarn"],
            description: "Package manager to use (default: pnpm)",
          },
        },
        required: ["name"],
      },
    },
    {
      name: "make_resource",
      description: "Generate full CRUD stack for an entity",
      inputSchema: {
        type: "object" as const,
        properties: {
          entity: { type: "string", description: "Entity name" },
          table: { type: "string", description: "Custom table name (plural)" },
          route: {
            type: "string",
            description: "Custom route path (e.g. /posts)",
          },
          force: { type: "boolean", description: "Overwrite existing files" },
        },
        required: ["entity"],
      },
    },
    {
      name: "add_database",
      description: "Add a database to an existing project",
      inputSchema: {
        type: "object" as const,
        properties: {
          database: {
            type: "string",
            enum: ["sqlite", "postgresql", "mysql", "mongodb"],
            description: "Database provider",
          },
        },
        required: ["database"],
      },
    },
    {
      name: "switch_database",
      description:
        "Switch database provider (schema and config only — data migration is manual)",
      inputSchema: {
        type: "object" as const,
        properties: {
          database: {
            type: "string",
            enum: ["sqlite", "postgresql", "mysql"],
            description: "Target database provider",
          },
        },
        required: ["database"],
      },
    },
  ],
}));

type Args = Record<string, unknown>;

function str(value: unknown): string {
  return String(value);
}

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: rawArgs } = req.params;
  const args = (rawArgs ?? {}) as Args;

  try {
    let cmd = "";

    if (name === "init_project") {
      cmd = `npx kickpress init ${str(args.name)}`;
      if (args.template) cmd += ` -t ${str(args.template)}`;
      if (args.database) cmd += ` -d ${str(args.database)}`;
      if (args.typescript === false) cmd += ` --no-typescript`;
      if (args.packageManager) cmd += ` -p ${str(args.packageManager)}`;
      cmd += ` -y`;
    } else if (name === "make_resource") {
      cmd = `npx kickpress make ${str(args.entity)}`;
      if (args.table) cmd += ` --table ${str(args.table)}`;
      if (args.route) cmd += ` --route ${str(args.route)}`;
      if (args.force) cmd += ` --force`;
    } else if (name === "add_database") {
      cmd = `npx kickpress add db ${str(args.database)}`;
    } else if (name === "switch_database") {
      cmd = `npx kickpress switch db ${str(args.database)}`;
    } else {
      throw new Error(`Unknown tool: ${name}`);
    }

    const output = execSync(cmd, { encoding: "utf-8" });
    return { content: [{ type: "text" as const, text: output || "Done!" }] };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      content: [{ type: "text" as const, text: `Error: ${message}` }],
      isError: true,
    };
  }
});

const transport = new StdioServerTransport();
await server.connect(transport);
