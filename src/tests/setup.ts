import '@testing-library/jest-dom'

// jsdom has no scrolling; the app scrolls to the top on every page change.
window.scrollTo = () => {}
