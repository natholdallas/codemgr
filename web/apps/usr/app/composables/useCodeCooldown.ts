// Resend cooldown shared by the code-based auth forms. The server enforces the
// same window and reports the remaining seconds; the local timer mirrors it so
// the button stays honest even without a round trip.
export function useCodeCooldown(seconds = 60) {
  const remaining = ref(0)
  let timer: ReturnType<typeof setInterval> | undefined

  function start(total = seconds) {
    remaining.value = total
    clearInterval(timer)
    timer = setInterval(() => {
      remaining.value -= 1
      if (remaining.value <= 0) clearInterval(timer)
    }, 1000)
  }

  onUnmounted(() => clearInterval(timer))

  return { remaining, start }
}
