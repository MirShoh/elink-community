// Server ishga tushganda bir marta: "Kun tartibim" eslatmalari (faqat PLANNER_URL bor saytda)
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.PLANNER_URL) (await import('./lib/server/planner-remind')).startReminders();
}
