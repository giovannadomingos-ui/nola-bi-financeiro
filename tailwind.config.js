/** @type {import('tailwindcss').Config} */
module.exports = {
  content:["./app/**/*.{js,ts,jsx,tsx,mdx}","./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme:{extend:{fontFamily:{sans:['Inter','system-ui','sans-serif']},colors:{nola:{500:'#E83B3B',600:'#d32f2f',700:'#c62828'}}}},
  plugins:[],
};
