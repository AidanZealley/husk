/** Beats on when the page is out of sight, where browsers all but stop its own timers. */
setInterval(() => postMessage(0), 1000 / 30)
