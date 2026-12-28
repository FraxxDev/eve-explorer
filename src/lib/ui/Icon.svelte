<script module lang="ts">
  const PATHS = {
    explore: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11M12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2',
    fit: 'M12 2.5l3 6.5v7l3.5 3.5h-13L9 16V9zM12 8v5',
    sell: 'M4 7h13M14 4l3 3-3 3M20 17H7M10 14l-3 3 3 3',
    market: 'M4 20h16M6 16l4-5 3.5 3L20 6M15.500 6H20v4.500',
    production: 'M4 20V10l5 3.500V10l5 3.500V4h5v16zM8 17h2M13 17h2',
    skills: 'M12 4L2.5 8.5 12 13l9.500-4.500zM6.500 10.500V16c1.500 1.500 3.500 2.200 5.500 2.200s4-.700 5.500-2.200v-5.500M21.500 8.500V15',
    hangar: 'M3 20V9l9-5 9 5v11M7 20v-8h10v8M7 16h10',
    wallet: 'M4 7h15v12H4zM4 7l11-3v3M19 11h-5v4h5M16 13h.010',
    game: 'M4 5h16v11H4zM9 20h6M12 16v4M10 8.500l4 2-4 2z',
    up: 'M6 14.500l6-6 6 6',
    down: 'M6 9.500l6 6 6-6',
    sites: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 8v5M12 15.5v.5',
    guide: 'M12 7c-2-1.700-5-2-8-1.500v12c3-.500 6-.200 8 1.500 2-1.700 5-2 8-1.500v-12c-3-.500-6-.200-8 1.500zM12 7v12',
    profile: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4.5 20c1-4 4-5.5 7.5-5.5s6.5 1.5 7.5 5.5',
    search: 'M10.5 4.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12M15 15l5 5',
    minus: 'M6 12h12',
    panels: 'M4 5h16v14H4zM10 5v14M10 12h10',
    close: 'M6 6l12 12M18 6L6 18',
    orbit: 'M12 10.500a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3M12 4.500a7.500 7.500 0 1 0 7.500 7.500M18 5a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3',
    ban: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M6.5 6.5l11 11',
    flag: 'M6 21V4M6 5h11l-2.5 3.5L17 12H6',
    plus: 'M12 5v14M5 12h14',
    send: 'M4 12l16-7-6 16-3-7z',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    star: 'M12 4l2.4 5.2 5.6.6-4.2 3.8 1.2 5.6L12 16.3 7 19.2l1.2-5.6L4 9.8l5.6-.6z',
    copy: 'M8 8h11v11H8zM5 15V5h10',
    trash: 'M5 7h14M9 7V4.5h6V7M7 7l1 13h8l1-13',
    save: 'M5 5h11l3 3v11H5zM8 5v5h7V5M8 19v-5h8v5',
    download: 'M12 4v11M8 11l4 4 4-4M5 20h14',
    sound: 'M4 9.500v5h3.500L12 19V5L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11',
    muted: 'M4 9.500v5h3.500L12 19V5L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5',
    refresh: 'M19 12a7 7 0 1 1-2-5M19 4v4h-4',
    focus: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
    cart: 'M3 4h2.500l2.500 11h9.500l2-8H6.200M9.500 18.500a1 1 0 1 0 0 2 1 1 0 0 0 0-2M16 18.500a1 1 0 1 0 0 2 1 1 0 0 0 0-2',
    legend: 'M5 6h1.500M5 12h1.500M5 18h1.500M10 6h10M10 12h10M10 18h10',
    help: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M9.5 9.8a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.4M12 16v.5',
    warn: 'M12 4l9 16H3zM12 10v4.5M12 17v.5',
    wormhole: 'M12 4a8 8 0 1 0 8 8M12 8a4 4 0 1 0 4 4M12 12h.010',
  };
  export type IconName = keyof typeof PATHS;
</script>

<script lang="ts">
  const { name, size = 18 }: { name: IconName; size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
  <path d={PATHS[name]} />
</svg>
