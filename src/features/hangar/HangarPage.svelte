<script lang="ts">
  import './hangar.css';
  import { t } from '../../lib/i18n/index.ts';
  import Dock from '../../lib/ui/Dock.svelte';
  import PlaceContents from './PlaceContents.svelte';
  import PlaceList from './PlaceList.svelte';
  import { Stock } from './stock.svelte.ts';

  const stock = new Stock();
</script>

{#snippet places()}<PlaceList {stock} />{/snippet}
{#snippet contents()}<PlaceContents {stock} />{/snippet}

<Dock page="hangar" columns={[{ width: 420, panels: [{ id: 'places' }] }, { panels: [{ id: 'contents' }] }]} panels={[
  { id: 'places', title: t.hangar.panels.places, view: places, min: 260 },
  { id: 'contents', title: t.hangar.panels.contents, view: contents, min: 260 },
]} />
