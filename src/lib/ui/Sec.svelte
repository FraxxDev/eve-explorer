<script lang="ts">
  import { securityColor, securityText } from './format.ts';
  const { value }: { value: number } = $props();
</script>

<span class="sec" style:color={securityColor(value)}>{securityText(value)}</span>

<style>
  .sec { font-weight: 600; min-width: 26px; display: inline-block; }
</style>
