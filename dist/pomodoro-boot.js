import { initPomodoro } from './pomodoro.js?v=2';
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initPomodoro);
else initPomodoro();
