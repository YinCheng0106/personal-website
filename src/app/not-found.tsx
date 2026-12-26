"use client";

import dynamic from "next/dynamic";

// Keep the animated scoreboard out of the root layout's initial chunks.
// Render the fallback page on the server, including its return link.
const NotFound = dynamic(() => import("./not-found-content"));

export default NotFound;
