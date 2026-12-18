import { initPomodoro } from './pomodoro.js?v=5';
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initPomodoro);
else initPomodoro();
