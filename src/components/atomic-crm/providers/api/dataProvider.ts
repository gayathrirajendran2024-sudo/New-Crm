import type {
  DataProvider,
  GetListParams,
  GetManyParams,
  GetManyReferenceParams,
  Identifier,
} from "ra-core";
import type {
  Deal,
  SalesFormData,
  SignUpData,
} from "../../types";
import type { ConfigurationContextValue } from "../../root/ConfigurationContext";
import { apiFetch } from "./httpClient";

const toQueryString = (params: Record<string, unknown>) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    if (typeof value === "object") {
      search.set(key, JSON.stringify(value));
      return;
    }
    search.set(key, String(value));
  });
  return search.toString();
};

const getList = async (resource: string, params: GetListParams) => {
  const query = toQueryString({
    page: params.pagination?.page,
    perPage: params.pagination?.perPage,
    sort: params.sort,
    filter: params.filter,
  });

  const response = await apiFetch<{ data: any[]; total: number }>(
    `/${resource}${query ? `?${query}` : ""}`,
  );

  return {
    data: response.data,
    total: response.total,
  };
};

const baseDataProvider: DataProvider = {
  getList,

  getOne: async (resource, params) => {
    return apiFetch<{ data: any }>(`/${resource}/${params.id}`);
  },

  getMany: async (resource: string, params: GetManyParams) => {
    const results = await Promise.all(
      params.ids.map((id) => apiFetch<{ data: any }>(`/${resource}/${id}`)),
    );
    return { data: results.map((result) => result.data) };
  },

  getManyReference: async (resource: string, params: GetManyReferenceParams) => {
    return getList(resource, {
      ...params,
      filter: {
        ...params.filter,
        [params.target]: params.id,
      },
    });
  },

  create: async (resource, params) => {
    return apiFetch<{ data: any }>(`/${resource}`, {
      method: "POST",
      body: JSON.stringify(params.data),
    });
  },

  update: async (resource, params) => {
    return apiFetch<{ data: any }>(`/${resource}/${params.id}`, {
      method: "PATCH",
      body: JSON.stringify(params.data),
    });
  },

  updateMany: async (resource, params) => {
    const responses = await Promise.all(
      params.ids.map((id) =>
        apiFetch<{ data: any }>(`/${resource}/${id}`, {
          method: "PATCH",
          body: JSON.stringify(params.data),
        }),
      ),
    );

    return { data: responses.map((response) => response.data.id) };
  },

  delete: async (resource, params) => {
    return apiFetch<{ data: any }>(`/${resource}/${params.id}`, {
      method: "DELETE",
    });
  },

  deleteMany: async (resource, params) => {
    const responses = await Promise.all(
      params.ids.map((id) =>
        apiFetch<{ data: any }>(`/${resource}/${id}`, {
          method: "DELETE",
        }),
      ),
    );
    return { data: responses.map((response) => response.data?.id ?? null) };
  },
};

export const dataProvider = {
  ...baseDataProvider,

  async signUp({ email, password, first_name, last_name }: SignUpData) {
    const response = await apiFetch<{
      token: string;
      user: { id: number; name: string; email: string };
    }>("/signup", {
      method: "POST",
      body: JSON.stringify({ first_name, last_name, email, password }),
    });

    return {
      id: response.user.id,
      email: response.user.email,
      password,
    };
  },

  async salesCreate(data: SalesFormData) {
    const response = await apiFetch<{ data: any }>("/users", {
      method: "POST",
      body: JSON.stringify(data),
    });
    return response.data;
  },

  async salesUpdate(id: Identifier, data: Partial<Omit<SalesFormData, "password">>) {
    const response = await apiFetch<{ data: any }>(`/users/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
    return response.data;
  },

  async updatePassword(_id: Identifier) {
    return true;
  },

  async unarchiveDeal(deal: Deal) {
    const response = await apiFetch<{ data: any }>(`/deals/${deal.id}`, {
      method: "PATCH",
      body: JSON.stringify({ archived_at: null }),
    });
    return [response];
  },

  async isInitialized() {
    const response = await apiFetch<{ isInitialized: boolean }>("/is-initialized");
    return response.isInitialized;
  },

  async mergeContacts(sourceId: Identifier, targetId: Identifier) {
    return apiFetch(`/contacts/merge`, {
      method: "POST",
      body: JSON.stringify({ sourceId, targetId }),
    });
  },

  async getConfiguration(): Promise<ConfigurationContextValue> {
    try {
      const response = await apiFetch<{ data: { config: ConfigurationContextValue } }>(
        "/configuration/1",
      );
      return response.data?.config ?? {};
    } catch {
      return {} as ConfigurationContextValue;
    }
  },

  async updateConfiguration(config: ConfigurationContextValue) {
    try {
      await apiFetch("/configuration/1", {
        method: "PATCH",
        body: JSON.stringify({ config }),
      });
    } catch {
      // noop fallback keeps UI functional when config endpoint is not implemented yet
    }
    return config;
  },
};

export type CrmDataProvider = typeof dataProvider;
