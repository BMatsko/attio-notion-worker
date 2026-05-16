import { Worker } from "@notionhq/workers";
import * as Builder from "@notionhq/workers/builder";
import * as Schema from "@notionhq/workers/schema";

const worker = new Worker();
export default worker;

const PAGE_SIZE = 500;

const attioCompanies = worker.database("attioCompanies", {
  type: "managed",
  initialTitle: "Attio Companies",
  primaryKeyProperty: "Attio Record ID",
  schema: {
    properties: {
      Name: Schema.title(),
      "Attio Record ID": Schema.richText(),
      Domain: Schema.richText(),
    },
  },
});

const attioPeople = worker.database("attioPeople", {
  type: "managed",
  initialTitle: "Attio People",
  primaryKeyProperty: "Attio Record ID",
  schema: {
    properties: {
      Name: Schema.title(),
      "Attio Record ID": Schema.richText(),
      Email: Schema.richText(),
      Company: Schema.relation({ database: attioCompanies }),
    },
  },
});

async function fetchAttioRecords(
  objectSlug: string,
  offset: number,
  limit: number,
) {
  const token = process.env.ATTIOAPITOKEN;
  const response = await fetch(
    `https://api.attio.com/v2/objects/${objectSlug}/records/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ limit, offset }),
    },
  );
  if (!response.ok) {
    throw new Error(
      `Attio ${objectSlug} query failed: ${response.status} ${await response.text()}`,
    );
  }
  return await response.json();
}

worker.sync("attioCompaniesToNotionSync", {
  database: attioCompanies,
  schedule: "30m",
  execute: async (state) => {
    const offset = state?.offset ?? 0;
    const payload = await fetchAttioRecords("companies", offset, PAGE_SIZE);
    const records = payload.data || [];
    const hasMore = records.length === PAGE_SIZE;

    return {
      changes: records.map((r: any) => {
        const recordId = r.id?.record_id ?? r.id;
        return {
          type: "upsert" as const,
          key: recordId,
          properties: {
            Name: Builder.title(r.values?.name?.[0]?.value || "Untitled"),
            "Attio Record ID": Builder.richText(recordId),
            Domain: Builder.richText(r.values?.domains?.[0]?.domain || ""),
          },
        };
      }),
      hasMore,
      nextState: hasMore ? { offset: offset + records.length } : { offset: 0 },
    };
  },
});

worker.sync("attioPeopleToNotionSync", {
  database: attioPeople,
  schedule: "30m",
  execute: async (state) => {
    const offset = state?.offset ?? 0;
    const payload = await fetchAttioRecords("people", offset, PAGE_SIZE);
    const records = payload.data || [];
    const hasMore = records.length === PAGE_SIZE;

    return {
      changes: records.map((r: any) => {
        const recordId = r.id?.record_id ?? r.id;
        const companyId = r.values?.company?.[0]?.target_record_id;
        return {
          type: "upsert" as const,
          key: recordId,
          properties: {
            Name: Builder.title(r.values?.name?.[0]?.value || "Untitled"),
            "Attio Record ID": Builder.richText(recordId),
            Email: Builder.richText(
              r.values?.email_addresses?.[0]?.value || "",
            ),
            Company: Builder.relation(companyId ? [companyId] : []),
          },
        };
      }),
      hasMore,
      nextState: hasMore ? { offset: offset + records.length } : { offset: 0 },
    };
  },
});
