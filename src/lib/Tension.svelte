<script lang="ts">
  // Die Saite: je straffer, desto angespannter. Nur Schmuck, die Aussage steht immer auch als Text da.
  let { level, numb = false }: { level: number; numb?: boolean } = $props();
  const sag = $derived(8 + ((10 - level) / 9) * 60);
</script>

<svg aria-hidden="true" viewBox="0 0 310 44">
  <path d={`M6 8 Q155 ${sag} 304 8`} stroke-dasharray={numb ? '14 16' : undefined} />
  <circle cx="6" cy="8" r="5" />
  <circle cx="304" cy="8" r="5" />
</svg>

<style>
  svg { display: block; width: 100%; height: auto; overflow: visible; }
  path { fill: none; stroke: var(--accent); stroke-width: 4; stroke-linecap: round; }
  circle { fill: var(--ink); }
</style>
