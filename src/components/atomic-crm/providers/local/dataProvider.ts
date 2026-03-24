import type {
  DataProvider,
  GetListParams,
  GetManyParams,
  GetManyReferenceParams,
  Identifier,
} from "ra-core";
import type { Deal, Sale, SalesFormData, SignUpData } from "../../types";
import type { ConfigurationContextValue } from "../../root/ConfigurationContext";
import { defaultConfiguration } from "../../root/defaultConfiguration";
import { getData, saveData } from "./storage";

type LocalDb = Record<string, any[]>;

const DB_KEY = "db";
const CONFIG_KEY = "configuration";

const now = () => new Date().toISOString();

const initialDb = (): LocalDb => ({
  users: [
    {
      id: 1,
      name: "Admin",
      email: "admin@local.dev",
      role: "admin",
      created_at: now(),
    },
  ],
  sales: [
    {
      id: 1,
      user_id: "1",
      first_name: "Admin",
      last_name: "User",
      email: "admin@local.dev",
      administrator: true,
      disabled: false,
      created_at: now(),
    },
  ],
  companies: [],
  leads: [],
  contacts: [],
  deals: [],
  contact_notes: [],
  deal_notes: [],
  tasks: [],
  tags: [],
  configuration: [{ id: 1, config: defaultConfiguration }],
});

const readDb = (): LocalDb => {
  const db = getData<LocalDb>(DB_KEY, initialDb());
  return { ...initialDb(), ...db };
};

const writeDb = (db: LocalDb) => {
  saveData(DB_KEY, db);
};

const getNextId = (records: any[]): number => {
  const ids = records
    .map((record) => Number(record?.id))
    .filter((id) => Number.isFinite(id));

  return ids.length ? Math.max(...ids) + 1 : 1;
};

const parseFilterKey = (key: string): { field: string; operator: string } => {
  if (key.endsWith("@eq")) return { field: key.slice(0, -3), operator: "eq" };
  if (key.endsWith("@neq")) return { field: key.slice(0, -4), operator: "neq" };
  if (key.endsWith("@lt")) return { field: key.slice(0, -3), operator: "lt" };
  if (key.endsWith("@lte")) return { field: key.slice(0, -4), operator: "lte" };
  if (key.endsWith("@gt")) return { field: key.slice(0, -3), operator: "gt" };
  if (key.endsWith("@gte")) return { field: key.slice(0, -4), operator: "gte" };
  if (key.endsWith("_eq")) return { field: key.slice(0, -3), operator: "eq" };
  if (key.endsWith("_neq")) return { field: key.slice(0, -4), operator: "neq" };
  if (key.endsWith("_lt")) return { field: key.slice(0, -3), operator: "lt" };
  if (key.endsWith("_lte")) return { field: key.slice(0, -4), operator: "lte" };
  if (key.endsWith("_gt")) return { field: key.slice(0, -3), operator: "gt" };
  if (key.endsWith("_gte")) return { field: key.slice(0, -4), operator: "gte" };
  if (key.endsWith("_eq_any"))
    return { field: key.slice(0, -7), operator: "eq_any" };
  return { field: key, operator: "eq" };
};

const toComparable = (value: any) => {
  if (value == null) return value;
  if (typeof value === "string" && !Number.isNaN(Number(value))) {
    return Number(value);
  }
  return value;
};

const applyFilter = (records: any[], filter?: Record<string, any>) => {
  if (!filter || !Object.keys(filter).length) return records;

  const qValue =
    typeof filter.q === "string"
      ? filter.q.toLowerCase()
      : typeof filter["@or"] === "object"
        ? String(Object.values(filter["@or"])[0] ?? "").toLowerCase()
        : "";

  return records.filter((record) => {
    if (qValue) {
      const haystack = JSON.stringify(record).toLowerCase();
      if (!haystack.includes(qValue)) return false;
    }

    return Object.entries(filter).every(([key, value]) => {
      if (key === "q" || key === "@or") return true;

      const { field, operator } = parseFilterKey(key);
      const recordValue = (record as Record<string, any>)[field];
      const left = toComparable(recordValue);
      const right = toComparable(value);

      switch (operator) {
        case "eq":
          return left === right;
        case "neq":
          return left !== right;
        case "lt":
          return left < right;
        case "lte":
          return left <= right;
        case "gt":
          return left > right;
        case "gte":
          return left >= right;
        case "eq_any": {
          const values = Array.isArray(value) ? value : [];
          return values.includes(left);
        }
        default:
          return true;
      }
    });
  });
};

const applySort = (records: any[], sort?: { field: string; order: string }) => {
  if (!sort?.field) return records;

  const direction = sort.order === "DESC" ? -1 : 1;
  return [...records].sort((a, b) => {
    const av = a?.[sort.field];
    const bv = b?.[sort.field];
    if (av == null && bv == null) return 0;
    if (av == null) return -1 * direction;
    if (bv == null) return 1 * direction;
    if (av < bv) return -1 * direction;
    if (av > bv) return 1 * direction;
    return 0;
  });
};

const applyPagination = (
  records: any[],
  pagination?: { page?: number; perPage?: number },
) => {
  const page = Math.max(1, pagination?.page ?? 1);
  const perPage = Math.max(1, pagination?.perPage ?? 25);
  const start = (page - 1) * perPage;
  return records.slice(start, start + perPage);
};

const baseDataProvider = {
  getList: async (resource: string, params: GetListParams) => {
    const db = readDb();
    const source = db[resource] ?? [];
    const filtered = applyFilter(source, params.filter as Record<string, any>);
    const sorted = applySort(filtered, params.sort as any);
    const paginated = applyPagination(sorted, params.pagination);

    return {
      data: paginated,
      total: filtered.length,
    };
  },

  getOne: async (resource, params) => {
    const db = readDb();
    const source = db[resource] ?? [];
    const record = source.find((item) => String(item.id) === String(params.id));
    if (!record) throw new Error("Record not found");
    return { data: record };
  },

  getMany: async (resource: string, params: GetManyParams) => {
    const db = readDb();
    const source = db[resource] ?? [];
    const ids = new Set(params.ids.map((id) => String(id)));
    return {
      data: source.filter((item) => ids.has(String(item.id))),
    };
  },

  getManyReference: async (
    resource: string,
    params: GetManyReferenceParams,
  ) => {
    return baseDataProvider.getList(resource, {
      ...params,
      filter: {
        ...(params.filter as object),
        [params.target]: params.id,
      },
    });
  },

  create: async (resource, params) => {
    const db = readDb();
    const source = [...(db[resource] ?? [])];
    const id =
      params.data.id != null ? params.data.id : getNextId(source as any[]);
    const record = {
      ...params.data,
      id,
      created_at: params.data.created_at ?? now(),
      updated_at: params.data.updated_at ?? now(),
    };
    source.push(record);
    db[resource] = source;
    writeDb(db);
    return { data: record };
  },

  update: async (resource, params) => {
    const db = readDb();
    const source = [...(db[resource] ?? [])];
    const index = source.findIndex(
      (item) => String(item.id) === String(params.id),
    );
    if (index === -1) throw new Error("Record not found");

    const updated = {
      ...source[index],
      ...params.data,
      id: source[index].id,
      updated_at: now(),
    };

    source[index] = updated;
    db[resource] = source;
    writeDb(db);

    return { data: updated };
  },

  updateMany: async (resource, params) => {
    const db = readDb();
    const source = [...(db[resource] ?? [])];
    const idSet = new Set(params.ids.map((id) => String(id)));

    const updatedIds: Identifier[] = [];
    db[resource] = source.map((item) => {
      if (!idSet.has(String(item.id))) return item;
      updatedIds.push(item.id);
      return {
        ...item,
        ...params.data,
        updated_at: now(),
      };
    });

    writeDb(db);
    return { data: updatedIds };
  },

  delete: async (resource, params) => {
    const db = readDb();
    const source = [...(db[resource] ?? [])];
    const index = source.findIndex(
      (item) => String(item.id) === String(params.id),
    );
    if (index === -1) throw new Error("Record not found");

    const [removed] = source.splice(index, 1);
    db[resource] = source;
    writeDb(db);

    return { data: removed };
  },

  deleteMany: async (resource, params) => {
    const db = readDb();
    const idSet = new Set(params.ids.map((id) => String(id)));
    const source = db[resource] ?? [];

    const removedIds = source
      .filter((item) => idSet.has(String(item.id)))
      .map((item) => item.id);

    db[resource] = source.filter((item) => !idSet.has(String(item.id)));
    writeDb(db);

    return { data: removedIds };
  },
} as DataProvider;

export const dataProvider = {
  ...baseDataProvider,

  async signUp({ email, password, first_name, last_name }: SignUpData) {
    const db = readDb();
    const users = [...(db.users ?? [])];
    const sales = [...(db.sales ?? [])];

    const existing = users.find(
      (user) => String(user.email).toLowerCase() === email.toLowerCase(),
    );

    if (existing) {
      throw new Error("Email already in use");
    }

    const id = getNextId(users);
    const user = {
      id,
      name: `${first_name} ${last_name}`.trim(),
      email,
      role: "admin",
      created_at: now(),
    };

    const sale: Sale = {
      id,
      user_id: String(id),
      first_name,
      last_name,
      email,
      administrator: true,
      disabled: false,
      password,
    };

    users.push(user);
    sales.push(sale);

    db.users = users;
    db.sales = sales;
    writeDb(db);

    return {
      id,
      email,
      password,
    };
  },

  async salesCreate(data: SalesFormData) {
    const db = readDb();
    const sales = [...(db.sales ?? [])];
    const id = getNextId(sales);

    const sale: Sale = {
      id,
      user_id: String(id),
      first_name: data.first_name,
      last_name: data.last_name,
      email: data.email,
      administrator: data.administrator,
      disabled: data.disabled,
      password: data.password,
    };

    sales.push(sale);
    db.sales = sales;
    writeDb(db);

    return sale;
  },

  async salesUpdate(id: Identifier, data: Partial<Omit<SalesFormData, "password">>) {
    const db = readDb();
    const sales = [...(db.sales ?? [])];
    const index = sales.findIndex((sale) => String(sale.id) === String(id));
    if (index === -1) throw new Error("User not found");

    const updated: Sale = {
      ...sales[index],
      ...data,
      id: sales[index].id,
      user_id: sales[index].user_id,
    };

    sales[index] = updated;
    db.sales = sales;
    writeDb(db);
    return updated;
  },

  async updatePassword(_id: Identifier) {
    return true;
  },

  async unarchiveDeal(deal: Deal) {
    const result = await baseDataProvider.update("deals", {
      id: deal.id,
      data: { archived_at: null },
      previousData: deal,
    });

    return [result];
  },

  async isInitialized() {
    const db = readDb();
    return (db.users ?? []).length > 0;
  },

  async mergeContacts(sourceId: Identifier, targetId: Identifier) {
    const db = readDb();

    db.contacts = (db.contacts ?? []).filter(
      (contact) => String(contact.id) !== String(sourceId),
    );

    db.deals = (db.deals ?? []).map((deal) => ({
      ...deal,
      contact_ids: Array.isArray(deal.contact_ids)
        ? deal.contact_ids.map((id: Identifier) =>
            String(id) === String(sourceId) ? targetId : id,
          )
        : deal.contact_ids,
    }));

    db.contact_notes = (db.contact_notes ?? []).map((note) => ({
      ...note,
      contact_id:
        String(note.contact_id) === String(sourceId)
          ? targetId
          : note.contact_id,
    }));

    writeDb(db);

    return {
      sourceId,
      targetId,
    };
  },

  async getConfiguration(): Promise<ConfigurationContextValue> {
    return getData<ConfigurationContextValue>(CONFIG_KEY, defaultConfiguration);
  },

  async updateConfiguration(config: ConfigurationContextValue) {
    saveData(CONFIG_KEY, config);

    const db = readDb();
    db.configuration = [{ id: 1, config }];
    writeDb(db);

    return config;
  },
};

export type CrmDataProvider = typeof dataProvider;
