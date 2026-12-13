// Shared by the popup and isolated content scripts. Keep existing sync storage keys.
const ForcePasteSettings = (() => {
  const defaults = { typingSpeed: 70, minTypingSpeed: 30, maxTypingSpeed: 300 };
  function normalize(values) {
    function limit(key, min, max) {
      const value = Number(values[key]);
      return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : defaults[key];
    }
    const minTypingSpeed = limit('minTypingSpeed', 10, 200);
    return {
      typingSpeed: limit('typingSpeed', 20, 200),
      minTypingSpeed,
      maxTypingSpeed: limit('maxTypingSpeed', Math.max(50, minTypingSpeed), 500),
    };
  }
  return { defaults, normalize };
})();
