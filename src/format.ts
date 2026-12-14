const ist = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false,
});

export const formatTime = (ms: number) => `${ist.format(ms)} IST`;
export const minutes = (start: number, end: number) => Math.round((end - start) / 60_000);
