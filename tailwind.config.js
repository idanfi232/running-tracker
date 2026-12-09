/** Design tokens: ink-blue ground, chalk text. Colour is reserved for meaning (step types). */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ink: '#0D1626', // app ground (deliberately blue, not neutral black)
        panel: '#15223A', // surfaces
        raised: '#1E2E4D', // inputs, inactive segments
        line: '#2B3C5E', // hairlines and dividers
        chalk: '#F1F4FA', // text and primary actions
        haze: '#9DB0CF', // secondary text
        dim: '#7B8FB0', // tertiary text, hints
        // Step types: the only colours in the app
        warmup: '#F3C14E',
        steady: '#3CCDB7',
        fast: '#FF6155',
        rest: '#5FA8FF',
        cooldown: '#A78BFA',
        danger: '#E5484D',
      },
      fontFamily: {
        sans: ['"Rubik Variable"', 'system-ui', 'sans-serif'],
        // Condensed figures fit larger digits into the same width: glanceable in sunlight.
        num: ['"Barlow Condensed"', '"Rubik Variable"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
