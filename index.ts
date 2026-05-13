import { Worker } from "@notionhq/workers";
import * as Builder from "@notionhq/workers/builder";
import * as Schema from "@notionhq/workers/schema";

const worker = new Worker();
export default worker;

const attioPeople = worker.database("attioPeople", {
  type: "managed",
  initialTitle: "Attio People",
  primaryKeyProperty: "Attio Record ID",
  schema: {
    properties: {
      Name: Schema.title(),
      "Attio Record ID": Schema.richText(),
      Email: Schema.richText(),
      Company: Schema.richText(),
      Description: Schema.richText(),
    },
  },
});

async function fetchAttioRecords(objectSlug, offset, limit) {
  const token = process.env.ATTIOAPITOKEN;
  const response = await fetch(`https://api.attio.com/v2/objects/${objectSlug}/records/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ limit, offset }),
  });
  return await response.json();
}

worker.sync("attioToNotionSync", {
  database: attioPeople,
  schedule: "30m",
  execute: async (state) => {
    const objectSlug = "people";
    const pageSize = 500;
    const offset = state?.offset ?? 0;
    const payload = await fetchAttioRecords(objectSlug, offset, pageSize);
    const records = payload.data || [];

    return {
      changes: records.map((r) => ({
        type: "upsert",
        key: r.id,
        properties: {
          Name: Builder.title(r.values?.name?.[0]?.value || "Untitled"),
          "Attio Record ID": Builder.richText(r.id),
          Email: Builder.richText(r.values?.email_addresses?.[0]?.value || ""),
          Company: Builder.richText(r.values?.company?.[0]?.target_record_id || ""),
        },
      })),
      hasMore: records.length === pageSize,
      nextState: records.length === pageSize ? { offset: offset + records.length } : undefined,
    };
  },
});