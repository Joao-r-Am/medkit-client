import { defineStore } from "pinia";
import { reactive } from "vue";
import { withSnakeKeys } from "@/utils/api-shape";
import type { IAuthUser } from "@/interfaces/users";

/** Usuário da sessão; vazio (`{}`) quando ninguém está logado. */
export type CurrentUser = Partial<IAuthUser>;

function readStoredUser(): CurrentUser {
  try {
    const raw = window.localStorage.getItem("user");
    // Sessões antigas guardaram o usuário só em camelCase.
    return raw ? withSnakeKeys<CurrentUser>(JSON.parse(raw)) : {};
  } catch {
    return {};
  }
}

export const useUserStore = defineStore("user", () => {
  const state = reactive<{ currentUser: CurrentUser }>({
    currentUser: readStoredUser()
  });

  const cleanCurrentUser = () => {
    state.currentUser = {};
    window.localStorage.removeItem("token");
    window.localStorage.removeItem("user");
    window.localStorage.removeItem("clinic");
  };

  const setCurrentUser = (user: CurrentUser) => {
    state.currentUser = user;
    window.localStorage.setItem("user", JSON.stringify(user));
  };

  return { state, cleanCurrentUser, setCurrentUser };
});
