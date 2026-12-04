// The AI engines that have a key (ChatGPT, Gemini, Claude). Asked once and shared by every AI button.
export function useAiEngines() {
  const state = useState('ai-engines', () => ({ list: [], preferred: '', loaded: false }));
  const chosen = useState('ai-engine', () => '');
  async function load(force = false) {
    if (state.value.loaded && !force) return;
    const data = await adminFetch('/api/admin/studio/ai/engines').catch(() => null);
    if (!data) return;
    state.value = { ...data, loaded: true };
    if (!data.list.some((e) => e.id === chosen.value)) chosen.value = data.preferred;
  }
  return { state, chosen, load };
}
