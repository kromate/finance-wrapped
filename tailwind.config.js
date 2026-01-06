/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './app/**/*.{vue,js,ts,jsx,tsx}',
    './components/**/*.{vue,js,ts,jsx,tsx}',
    './layouts/**/*.{vue,js,ts,jsx,tsx}',
    './pages/**/*.{vue,js,ts,jsx,tsx}',
    './plugins/**/*.{js,ts}',
    './nuxt.config.{js,ts}'
  ],
    theme: {
        container: {
            center: true,
            screens: {
                sm: '700px',
                md: '900px',
                lg: '1024px',
                xl: '1280px'
            }
        },
        extend: {
            colors: {
                primary: {
                    DEFAULT: 'var(--primary)',
                    400: 'var(--primary-500)',
                    500: 'var(--primary-500)',
                    600: 'var(--primary-600)',
                    700: 'var(--primary-700)',
                    800: 'var(--primary-800)',
                    900: 'var(--primary-900)',
                    1000: 'var(--primary-1000)',
                    1050: 'var(--primary-1050)'
                },
                grey: {
                    DEFAULT: 'var(--grey)',
                    100: 'var(--grey-100)',
                    300: 'var(--grey-300)'
                },

                secondary: 'var(--secondary)',
                tertiary: 'var(--tertiary)',
                secondaryLight: 'var(--secondaryLight)',
                light_primary: 'var(--light_primary)',
                faded_primary: 'var(--faded_primary)',
                more_faded_primary: 'var(--more_faded_primary)',
                sea: 'var(--sea)',
                danger: 'var(--danger)',
                greenx: 'var(--greenx)',
                light_grey: 'var(--light_grey)',
                grey_one: 'var(--grey_one)',
                grey_two: 'var(--grey_two)',
                grey_three: 'var(--grey_three)',
                grey_four: 'var(--grey_four)',
                grey_five: 'var(--grey_five)',
                grey_six: 'var(--grey_six)',
                grey_eight: 'var(--grey_eight)',
                grey_nine: 'var(--grey_nine)',
                grey_ten: 'var(--grey_ten)',
                grey_eleven: 'var(--grey_eleven)',
                grey_twelve: 'var(--grey_twelve)',
                soft_purple: 'var(--soft_purple)',
                baby_purple: 'var(--baby_purple)',
                dark_purple: 'var(--dark_purple)',
                grey_hundred: 'var(--grey-100)',
                light: 'var(--light)',
                dark: 'var(--dark)',
                line: 'var(--line)',
                hover: 'var(--hover)',
                subText: 'var(--subText)',
                subHead: 'var(--subHead)',
                headline: 'var(--headline)',
                headline_one: 'var(--headline_one)',
                textSecondary: 'var(--text-secondary)',
                success_500: 'var(--success_500)',
                primary_1050: 'var(--primary-1050)',
                form_fill: 'var(--form-fill)',
                form_fill_border: 'var(--form-fill-border)'
            },
            borderColor: {
                DEFAULT: '#D0D5DD'
            },
            fontWeight: {
                450: '450'
            }
        }
    },
  plugins: []
}
