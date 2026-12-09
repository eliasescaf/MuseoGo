/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      // Sistema visual propio: noche/acción/llama/superficie. El violeta
      // desaparece: todas las acciones principales usan el color de acción.
      colors: {
        noche: '#0F1F3D',
        accion: '#1D4ED8',
        llama: '#F59E0B',
        superficie: '#F7F8FB',
      },
      borderRadius: {
        tarjeta: '18px',
        control: '14px',
      },
      fontFamily: {
        fredoka: ["Fredoka_600SemiBold"],
        fredokaBold: ["Fredoka_700Bold"],
        nunito: ["Nunito_400Regular", "sans-serif"],
        nunitoBold: ["Nunito_700Bold", "sans-serif"],
        nunitoBlack: ["Nunito_900Black", "sans-serif"],
      }
    },
  },
  presets: [require("nativewind/preset")],
  plugins: [],
};
