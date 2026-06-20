// Run an async worker over items with a max concurrency limit.
// Results are returned in the SAME order as the input items.
// Used to speed up bulk IP / proxy-link lookups (instead of one-by-one await).
async function mapWithConcurrency(items, limit, worker) {
  const list = Array.isArray(items) ? items : [];
  const max = Math.max(1, Math.min(Number(limit) || 1, list.length || 1));
  const results = new Array(list.length);
  let nextIndex = 0;

  const runners = Array.from({ length: max }, async () => {
    while (true) {
      const current = nextIndex;
      nextIndex += 1;
      if (current >= list.length) return;
      results[current] = await worker(list[current], current);
    }
  });

  await Promise.all(runners);
  return results;
}

module.exports = { mapWithConcurrency };
