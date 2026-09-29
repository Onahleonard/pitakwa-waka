export const MOCK_USER = {
  id: "usr_101",
  name: "Lady Colette",
  email: "colette@pitakwa waka.com",
  role: "rider", // "rider" | "driver" | "admin"
  phone: "+2348000000000",
};

export function getCurrentUser() {
  return MOCK_USER;
}
