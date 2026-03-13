/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                hilton: {
                    blue: '#002F61',
                    offwhite: '#F0E9E6',
                    white: '#FFFFFF',
                    black: '#000000',
                }
            },
            fontFamily: {
                serif: ['"Hilton Serif"', 'serif'],
                sans: ['Inter', 'sans-serif'],
            }
        },
    },
    plugins: [],
}
