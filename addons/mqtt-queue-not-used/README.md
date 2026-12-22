# Queue / resend version (NOT USED)
Built and tested on 22 Dec 2026: numbered each message, held it until AWS acked, resent with tries + 1, survived restarts. Pratik chose the watch-only monitor instead (no second sender, no resends). Kept only as a record; do not deploy.
