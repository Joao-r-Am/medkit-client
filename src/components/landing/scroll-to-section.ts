/**
 * Rola até uma seção da landing. O router usa modo hash, então um link
 * `href="#pacientes"` vira a rota `/pacientes` (e o guard devolve para a
 * landing): a navegação entre seções é feita aqui, sem mexer na URL.
 */
export function scrollToSection(id: string): void {
  const target = document.getElementById(id);
  if (!target) return;

  const reduceMotion = window.matchMedia?.(
    "(prefers-reduced-motion: reduce)"
  ).matches;
  target.scrollIntoView({
    behavior: reduceMotion ? "auto" : "smooth",
    block: "start"
  });

  // Leva o foco junto, para teclado e leitor de tela continuarem dali.
  if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
}
