const { APP_TIMEZONE } = require("../config/constants");

// Calendar days ("YYYY-MM-DD") as they are in Lebanon, whatever time zone the
// server runs in. "YYYY-MM-DD" strings sort like dates, so they compare with < and >.

// Today's date in Lebanon (en-CA formats dates as YYYY-MM-DD).
const todayInLebanon = (now = new Date()) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: APP_TIMEZONE }).format(now);

module.exports = { todayInLebanon };
