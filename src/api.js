const API_URL =
  import.meta.env.VITE_API_URL || "https://amircola-api.ajamespage.workers.dev";

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

export const api = {
  getResidents: () => request("/residents"),
  login: (resident_id, pin) =>
    request("/login", {
      method: "POST",
      body: JSON.stringify({ resident_id, pin }),
    }),
  changePin: (resident_id, new_pin) =>
    request("/change-pin", {
      method: "POST",
      body: JSON.stringify({ resident_id, new_pin }),
    }),
  resetPin: (id) =>
    request(`/residents/${id}/reset-pin`, {
      method: "POST",
    }),
  getTasks: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/tasks${qs ? `?${qs}` : ""}`);
  },
  addTask: (title) =>
    request("/tasks", {
      method: "POST",
      body: JSON.stringify({ title }),
    }),
  updateTask: (id, payload) =>
    request(`/tasks/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteTask: (id) =>
    request(`/tasks/${id}`, {
      method: "DELETE",
    }),
  completeTask: (payload) =>
    request("/complete", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  uncompleteTask: (payload) =>
    request("/complete", {
      method: "DELETE",
      body: JSON.stringify(payload),
    }),
  getHistory: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/history${qs ? `?${qs}` : ""}`);
  },
  addResident: (payload) =>
    request("/residents", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateResident: (id, payload) =>
    request(`/residents/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteResident: (id) =>
    request(`/residents/${id}`, {
      method: "DELETE",
    }),
};