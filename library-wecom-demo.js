/* Enterprise WeChat (WeCom) document authorization, import, and demo controls for team libraries. */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'catpaw-wecom-auth';
  const MAX_BATCH_SELECT = 20;

  const escape = v => String(v ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  /* Colored WeCom brand/file icons (preserved across themes per design.md). */
  const wecomMenuBadge = `<svg class="wecom-menu-icon" viewBox="0.3 2.7 30.3 25.8" width="14" height="14" fill="none" aria-hidden="true">
    <path d="M13.053 2.7c7.033 0 12.754 4.954 12.754 11.084 0 .224-.01.445-.021.667l-.01.136-.102-.09a2.554 2.554 0 0 0-2.532-.504l-.091.03v-.451c-.16-4.558-4.573-8.24-10-8.24-1.13 0-2.217.16-3.232.454l-.43.133C5.673 7.164 3.05 10.241 3.05 13.821c0 2.52 1.3 4.788 3.365 6.348l.094.081a.9.9 0 0 1 .263.667l-.012.124-.351 1.996a.172.172 0 0 0 .254.178l2.293-1.323.085-.042c.2-.088.424-.1.633-.037l.4.115a11.53 11.53 0 0 0 2.98.385 11.59 11.59 0 0 0 3.437-.518l.073-.021.012.076a2.57 2.57 0 0 0 1.63 1.956l.166.064-.167.063a14.35 14.35 0 0 1-5.151.942 14.48 14.48 0 0 1-3.792-.5l-3.79 1.848a.96.96 0 0 1-1.374-.963l.345-3.292C1.9 19.938.3 17.025.3 13.788.3 7.653 6.018 2.7 13.054 2.7z" fill="#0082EF"/><path fill-rule="evenodd" clip-rule="evenodd" d="M25.29 15.105c.315.315.493.714.533 1.13h.003a4.591 4.591 0 0 0 1.42 2.798l.024.024a.467.467 0 0 1-.009.648.459.459 0 0 1-.648.01l-.024-.025c-.03-.036-.064-.07-.094-.103a4.629 4.629 0 0 0-2.686-1.32 1.877 1.877 0 0 1-1.148-.533 1.853 1.853 0 0 1 0-2.626 1.853 1.853 0 0 1 2.626 0l.003-.003z" fill="#2DBC00"/><path fill-rule="evenodd" clip-rule="evenodd" d="M30.275 22.61a1.836 1.836 0 0 1-1.13.533h-.003a4.624 4.624 0 0 0-2.701 1.326 1.291 1.291 0 0 0-.091.097l-.025.024a.467.467 0 0 1-.648-.009.459.459 0 0 1-.009-.648l.024-.024c.037-.03.07-.063.103-.094a4.63 4.63 0 0 0 1.32-2.686 1.877 1.877 0 0 1 .533-1.148 1.854 1.854 0 0 1 2.627 0 1.854 1.854 0 0 1 0 2.626v.003z" fill="#0082EF"/><path fill-rule="evenodd" clip-rule="evenodd" d="M22.773 27.595a1.836 1.836 0 0 1-.533-1.13h-.003a4.592 4.592 0 0 0-1.324-2.707.994.994 0 0 0-.097-.091l-.024-.024a.467.467 0 0 1 .01-.649.459.459 0 0 1 .647-.009l.025.025c.03.036.063.07.093.102a4.628 4.628 0 0 0 2.687 1.321 1.877 1.877 0 0 1 1.148.533 1.853 1.853 0 0 1 0 2.626 1.854 1.854 0 0 1-2.626 0l-.003.003z" fill="#FB6500"/><path fill-rule="evenodd" clip-rule="evenodd" d="M17.785 20.093a1.836 1.836 0 0 1 1.13-.533h.002a4.625 4.625 0 0 0 2.702-1.327c.033-.033.067-.066.09-.097l.025-.024a.467.467 0 0 1 .648.01c.182.181.185.46.01.647l-.025.025c-.036.03-.07.063-.103.093a4.63 4.63 0 0 0-1.32 2.687 1.877 1.877 0 0 1-.533 1.148 1.854 1.854 0 0 1-2.626 0 1.853 1.853 0 0 1 0-2.626v-.003z" fill="#FC0"/>
  </svg>`;

  const wecomQrBadge = `<svg class="wecom-qr-badge-icon" viewBox="0.3 2.7 30.3 25.8" width="28" height="24" fill="none" aria-hidden="true">
    <path d="M13.053 2.7c7.033 0 12.754 4.954 12.754 11.084 0 .224-.01.445-.021.667l-.01.136-.102-.09a2.554 2.554 0 0 0-2.532-.504l-.091.03v-.451c-.16-4.558-4.573-8.24-10-8.24-1.13 0-2.217.16-3.232.454l-.43.133C5.673 7.164 3.05 10.241 3.05 13.821c0 2.52 1.3 4.788 3.365 6.348l.094.081a.9.9 0 0 1 .263.667l-.012.124-.351 1.996a.172.172 0 0 0 .254.178l2.293-1.323.085-.042c.2-.088.424-.1.633-.037l.4.115a11.53 11.53 0 0 0 2.98.385 11.59 11.59 0 0 0 3.437-.518l.073-.021.012.076a2.57 2.57 0 0 0 1.63 1.956l.166.064-.167.063a14.35 14.35 0 0 1-5.151.942 14.48 14.48 0 0 1-3.792-.5l-3.79 1.848a.96.96 0 0 1-1.374-.963l.345-3.292C1.9 19.938.3 17.025.3 13.788.3 7.653 6.018 2.7 13.054 2.7z" fill="#0082EF"/><path fill-rule="evenodd" clip-rule="evenodd" d="M25.29 15.105c.315.315.493.714.533 1.13h.003a4.591 4.591 0 0 0 1.42 2.798l.024.024a.467.467 0 0 1-.009.648.459.459 0 0 1-.648.01l-.024-.025c-.03-.036-.064-.07-.094-.103a4.629 4.629 0 0 0-2.686-1.32 1.877 1.877 0 0 1-1.148-.533 1.853 1.853 0 0 1 0-2.626 1.853 1.853 0 0 1 2.626 0l.003-.003z" fill="#2DBC00"/><path fill-rule="evenodd" clip-rule="evenodd" d="M30.275 22.61a1.836 1.836 0 0 1-1.13.533h-.003a4.624 4.624 0 0 0-2.701 1.326 1.291 1.291 0 0 0-.091.097l-.025.024a.467.467 0 0 1-.648-.009.459.459 0 0 1-.009-.648l.024-.024c.037-.03.07-.063.103-.094a4.63 4.63 0 0 0 1.32-2.686 1.877 1.877 0 0 1 .533-1.148 1.854 1.854 0 0 1 2.627 0 1.854 1.854 0 0 1 0 2.626v.003z" fill="#0082EF"/><path fill-rule="evenodd" clip-rule="evenodd" d="M22.773 27.595a1.836 1.836 0 0 1-.533-1.13h-.003a4.592 4.592 0 0 0-1.324-2.707.994.994 0 0 0-.097-.091l-.024-.024a.467.467 0 0 1 .01-.649.459.459 0 0 1 .647-.009l.025.025c.03.036.063.07.093.102a4.628 4.628 0 0 0 2.687 1.321 1.877 1.877 0 0 1 1.148.533 1.853 1.853 0 0 1 0 2.626 1.854 1.854 0 0 1-2.626 0l-.003.003z" fill="#FB6500"/><path fill-rule="evenodd" clip-rule="evenodd" d="M17.785 20.093a1.836 1.836 0 0 1 1.13-.533h.002a4.625 4.625 0 0 0 2.702-1.327c.033-.033.067-.066.09-.097l.025-.024a.467.467 0 0 1 .648.01c.182.181.185.46.01.647l-.025.025c-.036.03-.07.063-.103.093a4.63 4.63 0 0 0-1.32 2.687 1.877 1.877 0 0 1-.533 1.148 1.854 1.854 0 0 1-2.626 0 1.853 1.853 0 0 1 0-2.626v-.003z" fill="#FC0"/>
  </svg>`;

  const wecomLockIllustration = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <g clip-path="url(#wecomGrantDocLockClip)">
      <path d="M12.4971 1.25003C12.9155 1.24978 13.2452 1.24983 13.5635 1.3262C13.844 1.39353 14.1125 1.50462 14.3584 1.6553C14.6376 1.8264 14.8712 2.05932 15.167 2.35549L19.6445 6.83401C19.9406 7.12973 20.1737 7.36253 20.3447 7.64163C20.4954 7.88768 20.6075 8.15595 20.6748 8.43655C20.7513 8.75489 20.7503 9.08445 20.75 9.50296V14C20.75 14.4142 20.4142 14.75 20 14.75C19.586 14.7498 19.25 14.4141 19.25 14V9.57522C19.25 9.44503 19.2499 9.33848 19.249 9.25003H15.5C13.9814 9.24983 12.75 8.01868 12.75 6.50003V2.751C12.6616 2.75011 12.555 2.75003 12.4248 2.75003H8.80078C7.94833 2.75003 7.35325 2.75031 6.89062 2.78811C6.43699 2.8252 6.17598 2.89453 5.97852 2.99514C5.55534 3.21082 5.21178 3.55537 4.99609 3.97854C4.89547 4.17603 4.82616 4.43688 4.78906 4.89065C4.75127 5.35324 4.75 5.94752 4.75 6.79983V17.2002C4.75 18.0526 4.75127 18.6467 4.78906 19.1094C4.82615 19.5633 4.89545 19.824 4.99609 20.0215C5.21176 20.4447 5.55534 20.7892 5.97852 21.0049C6.17598 21.1056 6.437 21.1748 6.89062 21.2119C7.35325 21.2497 7.94833 21.25 8.80078 21.25H9.15039C9.56456 21.25 9.90032 21.5859 9.90039 22C9.90039 22.4142 9.5646 22.75 9.15039 22.75H8.76855C7.95572 22.75 7.29946 22.7505 6.76855 22.7071C6.22212 22.6624 5.74194 22.5681 5.29785 22.3418C4.59224 21.9823 4.0187 21.4078 3.65918 20.7022C3.43294 20.258 3.33861 19.7781 3.29395 19.2315C3.25058 18.7006 3.24999 18.0451 3.25 17.2324V6.7676C3.24999 5.95496 3.25058 5.29939 3.29395 4.76858C3.33861 4.22204 3.43291 3.74203 3.65918 3.29788C4.01867 2.59233 4.59233 2.01874 5.29785 1.65921C5.74199 1.43291 6.22205 1.33766 6.76855 1.29299C7.29946 1.24961 7.95571 1.25003 8.76855 1.25003H12.4971ZM15.75 13C17.3612 13 18.556 14.2813 18.8975 15.8399C18.9402 15.8503 18.9822 15.859 19.0225 15.8721C19.7835 16.1194 20.3806 16.7165 20.6279 17.4776C20.7502 17.8541 20.75 18.3195 20.75 19.25C20.75 20.1805 20.7502 20.6459 20.6279 21.0225L20.5771 21.1631C20.305 21.8567 19.736 22.3961 19.0225 22.628L18.876 22.668C18.522 22.7498 18.0637 22.75 17.25 22.75H14.25C13.4362 22.75 12.978 22.7499 12.624 22.668L12.4775 22.628C11.7166 22.3806 11.1193 21.7835 10.8721 21.0225C10.7498 20.646 10.75 20.1804 10.75 19.25C10.75 18.4361 10.7502 17.978 10.832 17.6241L10.8721 17.4776C11.1039 16.7641 11.6434 16.195 12.3369 15.9229L12.4775 15.8721C12.5174 15.8592 12.5593 15.8502 12.6016 15.8399C12.9429 14.2813 14.1389 13.0002 15.75 13ZM14.25 17.25C13.2045 17.25 13.0352 17.2685 12.9414 17.2989C12.6371 17.3978 12.3977 17.6371 12.2988 17.9414C12.2685 18.0352 12.25 18.2046 12.25 19.25C12.25 20.2954 12.2685 20.4648 12.2988 20.5586C12.3977 20.8629 12.6371 21.1022 12.9414 21.2012C13.0352 21.2316 13.2045 21.25 14.25 21.25H17.25C18.2946 21.25 18.4648 21.2315 18.5586 21.2012C18.863 21.1023 19.1022 20.863 19.2012 20.5586C19.2315 20.4649 19.25 20.2958 19.25 19.25C19.25 18.2042 19.2315 18.0352 19.2012 17.9414C19.1022 17.6371 18.863 17.3978 18.5586 17.2989C18.4648 17.2686 18.2946 17.25 17.25 17.25H14.25ZM15.75 14.5C15.1345 14.5002 14.4876 14.965 14.1816 15.75H17.3184C17.0123 14.965 16.3655 14.5 15.75 14.5ZM14.25 6.50003C14.25 7.19026 14.8098 7.74983 15.5 7.75003H18.4395L14.25 3.56057V6.50003Z" fill="currentColor"/>
    </g>
    <defs>
      <clipPath id="wecomGrantDocLockClip">
        <rect width="24" height="24" rx="5" fill="white"/>
      </clipPath>
    </defs>
  </svg>`;

  /* 24x24 outline icons from icon-preview.html */
  const icons = {
    close: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5 17.5 17.5m0-11-11 11"/></svg>',
    more: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></g></svg>',
    unlink: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.2 6H8.5a6 6 0 0 0 0 12h1.7M13.8 6h1.7a6 6 0 0 1 0 12h-1.7M5 5l14 14"/></svg>',
    search: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M16.489 17.5497C14.8753 18.922 12.7843 19.75 10.5 19.75C5.39137 19.75 1.25 15.6086 1.25 10.5C1.25 5.39137 5.39137 1.25 10.5 1.25C15.6086 1.25 19.75 5.39137 19.75 10.5C19.75 12.7843 18.922 14.8753 17.5497 16.489L22.5303 21.4697C22.8232 21.7626 22.8232 22.2374 22.5303 22.5303C22.2374 22.8232 21.7626 22.8232 21.4697 22.5303L16.489 17.5497ZM2.75 10.5C2.75 6.21979 6.21979 2.75 10.5 2.75C14.7802 2.75 18.25 6.21979 18.25 10.5C18.25 12.589 17.4235 14.485 16.0796 15.8788C16.0408 15.905 16.004 15.9353 15.9697 15.9697C15.9353 16.004 15.905 16.0408 15.8788 16.0796C14.485 17.4235 12.589 18.25 10.5 18.25C6.21979 18.25 2.75 14.7802 2.75 10.5Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor" stroke="none"/></svg>',
    refresh: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><g transform="translate(0 -.5)"><path d="M20.5 10a9 9 0 1 0 .5 4M20.5 5.5V10H16"/></g></svg>',
    eye: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.25C9.92893 8.25 8.25 9.92893 8.25 12C8.25 14.0711 9.92893 15.75 12 15.75C14.0711 15.75 15.75 14.0711 15.75 12C15.75 9.92893 14.0711 8.25 12 8.25ZM9.75 12C9.75 10.7574 10.7574 9.75 12 9.75C13.2426 9.75 14.25 10.7574 14.25 12C14.25 13.2426 13.2426 14.25 12 14.25C10.7574 14.25 9.75 13.2426 9.75 12Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor" stroke="none"/><path d="M12 3.25C7.48587 3.25 4.44529 5.9542 2.68057 8.24686L2.64874 8.2882C2.24964 8.80653 1.88206 9.28392 1.63269 9.8484C1.36564 10.4529 1.25 11.1117 1.25 12C1.25 12.8883 1.36564 13.5471 1.63269 14.1516C1.88206 14.7161 2.24964 15.1935 2.64875 15.7118L2.68057 15.7531C4.44529 18.0458 7.48587 20.75 12 20.75C16.5141 20.75 19.5547 18.0458 21.3194 15.7531L21.3512 15.7118C21.7504 15.1935 22.1179 14.7161 22.3673 14.1516C22.6344 13.5471 22.75 12.8883 22.75 12C22.75 11.1117 22.6344 10.4529 22.3673 9.8484C22.1179 9.28391 21.7504 8.80652 21.3512 8.28818L21.3194 8.24686C19.5547 5.9542 16.5141 3.25 12 3.25ZM3.86922 9.1618C5.49864 7.04492 8.15036 4.75 12 4.75C15.8496 4.75 18.5014 7.04492 20.1308 9.1618C20.5694 9.73159 20.8263 10.0721 20.9952 10.4545C21.1532 10.812 21.25 11.2489 21.25 12C21.25 12.7511 21.1532 13.188 20.9952 13.5455C20.8263 13.9279 20.5694 14.2684 20.1308 14.8382C18.5014 16.9551 15.8496 19.25 12 19.25C8.15036 19.25 5.49864 16.9551 3.86922 14.8382C3.43064 14.2684 3.17374 13.9279 3.00476 13.5455C2.84684 13.188 2.75 12.7511 2.75 12C2.75 11.2489 2.84684 10.812 3.00476 10.4545C3.17374 10.0721 3.43063 9.73159 3.86922 9.1618Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor" stroke="none"/></svg>',
    eyeOff: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.25C9.92893 8.25 8.25 9.92893 8.25 12C8.25 14.0711 9.92893 15.75 12 15.75C14.0711 15.75 15.75 14.0711 15.75 12C15.75 9.92893 14.0711 8.25 12 8.25ZM9.75 12C9.75 10.7574 10.7574 9.75 12 9.75C13.2426 9.75 14.25 10.7574 14.25 12C14.25 13.2426 13.2426 14.25 12 14.25C10.7574 14.25 9.75 13.2426 9.75 12Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor" stroke="none"/><path d="M12 3.25C7.48587 3.25 4.44529 5.9542 2.68057 8.24686L2.64874 8.2882C2.24964 8.80653 1.88206 9.28392 1.63269 9.8484C1.36564 10.4529 1.25 11.1117 1.25 12C1.25 12.8883 1.36564 13.5471 1.63269 14.1516C1.88206 14.7161 2.24964 15.1935 2.64875 15.7118L2.68057 15.7531C4.44529 18.0458 7.48587 20.75 12 20.75C16.5141 20.75 19.5547 18.0458 21.3194 15.7531L21.3512 15.7118C21.7504 15.1935 22.1179 14.7161 22.3673 14.1516C22.6344 13.5471 22.75 12.8883 22.75 12C22.75 11.1117 22.6344 10.4529 22.3673 9.8484C22.1179 9.28391 21.7504 8.80652 21.3512 8.28818L21.3194 8.24686C19.5547 5.9542 16.5141 3.25 12 3.25ZM3.86922 9.1618C5.49864 7.04492 8.15036 4.75 12 4.75C15.8496 4.75 18.5014 7.04492 20.1308 9.1618C20.5694 9.73159 20.8263 10.0721 20.9952 10.4545C21.1532 10.812 21.25 11.2489 21.25 12C21.25 12.7511 21.1532 13.188 20.9952 13.5455C20.8263 13.9279 20.5694 14.2684 20.1308 14.8382C18.5014 16.9551 15.8496 19.25 12 19.25C8.15036 19.25 5.49864 16.9551 3.86922 14.8382C3.43064 14.2684 3.17374 13.9279 3.00476 13.5455C2.84684 13.188 2.75 12.7511 2.75 12C2.75 11.2489 2.84684 10.812 3.00476 10.4545C3.17374 10.0721 3.43063 9.73159 3.86922 9.1618Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor" stroke="none"/><path d="M3.46967 3.46967C3.76256 3.17678 4.23744 3.17678 4.53033 3.46967L20.5303 19.4697C20.8232 19.7626 20.8232 20.2374 20.5303 20.5303C20.2374 20.8232 19.7626 20.8232 19.4697 20.5303L3.46967 4.53033C3.17678 4.23744 3.17678 3.76256 3.46967 3.46967Z" fill="currentColor" stroke="none"/></svg>',
    chevronDown: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
    check: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7"/></svg>',
    external: '<svg class="ic wecom-external-ic" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.75 11.25 11.25 4.75M6 4.75h5.25V10"/></svg>',
    folder: '<img class="library-file-icon" src="assets/library-page/folder.svg" alt="">'
  };

  function wecomTypeIcon(kind) {
    const sheet = kind === 'sheet';
    return `<img class="library-file-icon wecom-doc-icon" src="${sheet ? 'assets/artifact-excel.svg' : 'assets/artifact-doc.svg'}" alt="${sheet ? '企微表格' : '企微文档'}">`;
  }

  /* Candidate WeCom online documents & spreadsheets returned by "选择文档" (Comment #2: docs & sheets only). */
  const remoteCatalog = [
    {
      remoteId: 'wecom-remote-shift',
      name: '华东区门店排班与交接规范',
      wecomKind: 'doc',
      wecomUrl: 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaShiftRule2026',
      recentLabel: '今天 15:40',
      size: 18600,
      content: '# 华东区门店排班与交接规范\n\n## 排班原则\n工作日按午晚双高峰排班，周末及法定节假日提前 30 分钟补齐迎宾与传菜岗。单班次连续在岗不超过 8 小时。\n\n## 交接班核对项\n1. 收银备用金与异常退单登记表当面签字交接。\n2. 冷藏柜、冷冻柜温控巡检记录补齐。\n3. 客诉未结工单需在企微门店群同步当班店长。\n'
    },
    {
      remoteId: 'wecom-remote-ice-loss',
      name: '夏季冰饮原料损耗核算表',
      wecomKind: 'sheet',
      wecomUrl: 'https://doc.weixin.qq.com/sheet/e3_AQkA8wbaIceLoss2026',
      recentLabel: '今天 11:20',
      size: 24200,
      content: '# 夏季冰饮原料损耗核算表\n\n| 原料名称 | 标准出杯量 | 本周实盘损耗率 | 预警阈值 | 责任岗位 |\n| --- | --- | --- | --- | --- |\n| 冷萃茉莉茶底 | 220 ml/杯 | 2.1% | 3.0% | 水吧早班 |\n| 鲜切香水柠檬 | 35 g/杯 | 4.6% | 4.0% | 备餐岗（需复核） |\n| 手作黑糖珍珠 | 50 g/杯 | 3.2% | 4.5% | 水吧晚班 |\n| 冷藏厚椰乳 | 80 ml/杯 | 1.8% | 2.5% | 水吧全天 |\n'
    },
    {
      remoteId: 'wecom-remote-q2-sop',
      name: '2026Q2 门店巡检 SOP',
      wecomKind: 'doc',
      wecomUrl: 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaACcSOP2026Q2',
      recentLabel: '今天 09:35',
      size: 25190,
      content: '# 2026Q2 门店巡检 SOP\n\n## 巡检频次与打分标准\n区域督导每双周完成一次全项到店巡检，满分 100 分，低于 85 分需在 48 小时内提交整改照片。\n\n## 重点核查模块\n- **前厅动线**：候位叫号屏音量正常、菜单灯箱无缺货漏贴、餐桌翻台清洁不超过 3 分钟。\n- **后厨食安**：开封效期标签完整、生熟砧板分区存放、留样盒记录齐全。\n'
    },
    {
      remoteId: 'wecom-remote-complaint',
      name: '外卖差评回复与客诉升级指引',
      wecomKind: 'doc',
      wecomUrl: 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaComplaint2026',
      recentLabel: '昨天 18:45',
      size: 16800,
      content: '# 外卖差评回复与客诉升级指引\n\n## 响应时效\n门店收到平台一星/二星评价后，值班经理须在 2 小时内完成电话回访并在后台实事求是回复。\n\n## 升级红线\n涉及异物、食安不适或疑似批量撒漏的订单，立即暂停同批次原料出品，并在 30 分钟内上报区域运营经理。\n'
    },
    {
      remoteId: 'wecom-remote-coldchain',
      name: '门店冷链温控每日巡查表',
      wecomKind: 'sheet',
      wecomUrl: 'https://doc.weixin.qq.com/sheet/e3_AQkA8wbaColdChain2026',
      recentLabel: '昨天 15:10',
      size: 19400,
      content: '# 门店冷链温控每日巡查表\n\n| 设备编号 | 标准温区 | 09:00 开店前 | 15:00 午市后 | 21:30 闭店前 | 状态 |\n| --- | --- | --- | --- | --- | --- |\n| 1号前厅饮品冷藏柜 | 0–4 °C | 2.4 °C | 3.1 °C | 2.6 °C | 正常 |\n| 2号后厨肉品冷冻柜 | -18 °C 以下 | -20.2 °C | -19.5 °C | -20.0 °C | 正常 |\n| 3号备餐台沙拉冷井 | 0–5 °C | 3.0 °C | 4.2 °C | 3.5 °C | 正常 |\n'
    },
    {
      remoteId: 'wecom-remote-trial-review',
      name: '新店试营业首周复盘模板',
      wecomKind: 'doc',
      wecomUrl: 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaTrialWeek2026',
      recentLabel: '12-15 16:30',
      size: 14900,
      content: '# 新店试营业首周复盘模板\n\n## 核心指标概览\n按日记录午晚市翻台率、平均出餐时长、退菜率及大众点评新增评价关键词。\n\n## 待办闭环表\n逐项列出设备调试、人员排班缺口与首批顾客高频反馈菜品。\n'
    },
    {
      remoteId: 'wecom-remote-supplier-score',
      name: '供应商季度考核评分表',
      wecomKind: 'sheet',
      wecomUrl: 'https://doc.weixin.qq.com/sheet/e3_AQkA8wbaSupplierQ4',
      recentLabel: '12-14 10:15',
      size: 21500,
      content: '# 供应商季度考核评分表\n\n| 供应商 | 准时到货率 (40%) | 抽检合格率 (40%) | 售后响应 (20%) | 综合得分 |\n| --- | --- | --- | --- | --- |\n| 青禾生鲜供应链 | 99.2% | 99.5% | 96 分 | 98.7 |\n| 华东乳品直配中心 | 98.5% | 100% | 94 分 | 98.2 |\n| 绿源包材印务 | 95.0% | 98.0% | 90 分 | 95.2 |\n'
    },
    {
      remoteId: 'wecom-remote-restricted',
      name: '区域督导暗访原始记录',
      wecomKind: 'doc',
      wecomUrl: 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaSecretAudit',
      recentLabel: '12-13 19:05',
      size: 12400,
      failReason: '原文档已关闭导出权限',
      content: ''
    },
    {
      remoteId: 'wecom-remote-winter-menu',
      name: '冬季热饮上新配方与出品卡',
      wecomKind: 'doc',
      wecomUrl: 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaWinterMenu2026',
      recentLabel: '12-13 14:20',
      size: 20400,
      content: '# 冬季热饮上新配方与出品卡\n\n涵盖桂花酒酿牛乳、烤梨清润茶等 4 款冬季热饮的标准克重、加热温度与出品杯贴规范。\n'
    },
    {
      remoteId: 'wecom-remote-daily-stock',
      name: '门店晚市打烊盘点日报表',
      wecomKind: 'sheet',
      wecomUrl: 'https://doc.weixin.qq.com/sheet/e3_AQkA8wbaDailyStock2026',
      recentLabel: '12-12 22:15',
      size: 17800,
      content: '# 门店晚市打烊盘点日报表\n\n| 品类 | 账面库存 | 实盘数量 | 差异说明 |\n| --- | --- | --- | --- |\n| 鲜牛乳 1L 装 | 18 盒 | 18 盒 | 账实相符 |\n| 现萃茶包 | 42 包 | 41 包 | 试饮消耗 1 包 |\n'
    },
    {
      remoteId: 'wecom-remote-allergen',
      name: '常见过敏原提示与点单话术',
      wecomKind: 'doc',
      wecomUrl: 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaAllergenGuide',
      recentLabel: '12-12 16:05',
      size: 13600,
      content: '# 常见过敏原提示与点单话术\n\n乳制品、坚果碎、麸质及芒果类原料需在收银点单与外卖备注核对时主动提醒。\n'
    },
    {
      remoteId: 'wecom-remote-equip-maint',
      name: '制冰机与咖啡机周度保养记录表',
      wecomKind: 'sheet',
      wecomUrl: 'https://doc.weixin.qq.com/sheet/e3_AQkA8wbaEquipMaint2026',
      recentLabel: '12-11 17:50',
      size: 16200,
      content: '# 制冰机与咖啡机周度保养记录表\n\n记录每周滤芯冲洗、冲煮头反冲洗及冷凝器除尘完成情况。\n'
    },
    {
      remoteId: 'wecom-remote-new-hire',
      name: '兼职伙伴前三天带教通关清单',
      wecomKind: 'doc',
      wecomUrl: 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaNewHire3Days',
      recentLabel: '12-11 11:10',
      size: 15800,
      content: '# 兼职伙伴前三天带教通关清单\n\n按洗手消毒、物料效期识别、标准迎宾语与基础打包动线分阶段考核签字。\n'
    },
    {
      remoteId: 'wecom-remote-pkg-spec',
      name: '外卖防撒漏封口与双层打包标准',
      wecomKind: 'doc',
      wecomUrl: 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaTakeoutPack',
      recentLabel: '12-10 19:30',
      size: 17100,
      content: '# 外卖防撒漏封口与双层打包标准\n\n热汤与热饮统一加贴十字防漏膜，冷热餐品分袋装入并核对食安封签完整性。\n'
    },
    {
      remoteId: 'wecom-remote-promo-roi',
      name: '双十二商圈团购核销与毛利测算表',
      wecomKind: 'sheet',
      wecomUrl: 'https://doc.weixin.qq.com/sheet/e3_AQkA8wbaPromoRoi1212',
      recentLabel: '12-10 10:45',
      size: 26400,
      content: '# 双十二商圈团购核销与毛利测算表\n\n汇总双人餐、下午茶次卡在各门店的核销率、引流新客占比与实收毛利率。\n'
    },
    {
      remoteId: 'wecom-remote-fire-safety',
      name: '商场门店闭店断电断气安全核查单',
      wecomKind: 'doc',
      wecomUrl: 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaFireSafetyCheck',
      recentLabel: '12-09 22:05',
      size: 14200,
      content: '# 商场门店闭店断电断气安全核查单\n\n闭店值班长逐一拍照确认非长通电源关闭、水阀总闸闭合及消防通道无杂物堆放。\n'
    },
    {
      remoteId: 'wecom-remote-energy-cost',
      name: '华东门店月度水电能耗对比台账',
      wecomKind: 'sheet',
      wecomUrl: 'https://doc.weixin.qq.com/sheet/e3_AQkA8wbaEnergyLedger',
      recentLabel: '12-09 15:25',
      size: 22900,
      content: '# 华东门店月度水电能耗对比台账\n\n对比各门店单平能耗与单杯水电成本，定位空调与冷藏设备异常耗电时段。\n'
    },
    {
      remoteId: 'wecom-remote-vip-script',
      name: '企微社群老客复购企划与周三会员日话术',
      wecomKind: 'doc',
      wecomUrl: 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaVipWednesday',
      recentLabel: '12-08 18:00',
      size: 16500,
      content: '# 企微社群老客复购企划与周三会员日话术\n\n整理周三买一赠一券包推送节奏、门店自提引导文案与常见咨询标准答复。\n'
    },
    {
      remoteId: 'wecom-remote-waste-log',
      name: '后厨报废食材登记与原因分类表',
      wecomKind: 'sheet',
      wecomUrl: 'https://doc.weixin.qq.com/sheet/e3_AQkA8wbaKitchenWaste',
      recentLabel: '12-08 11:40',
      size: 18300,
      content: '# 后厨报废食材登记与原因分类表\n\n按过效期、操作失误、来货受损三类统计每日报废金额并追踪周环比变化。\n'
    },
    {
      remoteId: 'wecom-remote-emergency',
      name: '突发停水停电及收银断网应急预案',
      wecomKind: 'doc',
      wecomUrl: 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaEmergencyPlan',
      recentLabel: '12-07 16:15',
      size: 19800,
      content: '# 突发停水停电及收银断网应急预案\n\n明确备用热点切换、离线手工记单流程、外卖平台临时置休权限及顾客安抚补偿标准。\n'
    },
    {
      remoteId: 'wecom-remote-mystery-shop',
      name: '第四季度神秘顾客体验评分汇总表',
      wecomKind: 'sheet',
      wecomUrl: 'https://doc.weixin.qq.com/sheet/e3_AQkA8wbaMysteryShopQ4',
      recentLabel: '12-06 14:50',
      size: 23700,
      content: '# 第四季度神秘顾客体验评分汇总表\n\n从迎宾响应、点单推荐、出品温度、桌面整洁度四个维度汇总 32 家门店暗访得分。\n'
    },
    {
      remoteId: 'wecom-remote-holiday-prep',
      name: '元旦跨年大客流备货系数与排班预案',
      wecomKind: 'doc',
      wecomUrl: 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaNewYearPrep',
      recentLabel: '12-05 17:35',
      size: 21100,
      content: '# 元旦跨年大客流备货系数与排班预案\n\n核心购物中心店按平日 2.4 倍订货，跨年夜延长营业门店需提前协调物流夜配时段。\n'
    },
    {
      remoteId: 'wecom-remote- utensil-count',
      name: '前厅器皿与打包耗材安全库存基数表',
      wecomKind: 'sheet',
      wecomUrl: 'https://doc.weixin.qq.com/sheet/e3_AQkA8wbaPackagingSafety',
      recentLabel: '12-04 13:20',
      size: 17500,
      content: '# 前厅器皿与打包耗材安全库存基数表\n\n规定热饮杯、冷饮杯、双杯托、保温袋等高频耗材的最低订货触发线。\n'
    },
    {
      remoteId: 'wecom-remote-store-handover',
      name: '新老店长调店资产与证照交接核对清单',
      wecomKind: 'doc',
      wecomUrl: 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaManagerHandover',
      recentLabel: '12-03 09:55',
      size: 16100,
      content: '# 新老店长调店资产与证照交接核对清单\n\n包含食品经营许可证原件、员工健康证台账、固定资产盘点表与门店印章钥匙移交确认。\n'
    }
  ];

  function loadAuth() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (parsed && ['unbound', 'credential_expired', 'unauthorized', 'auth_expired', 'authorized'].includes(parsed.status)) {
        return { status: parsed.status, botId: parsed.botId || 'bot_miaoshou_8842' };
      }
    } catch (_) { /* ignore storage parse issues */ }
    /* Default to passive 7-day auth expiration so the lightweight alert and recovery flow are immediately visible. */
    return { status: 'auth_expired', botId: 'bot_miaoshou_8842' };
  }

  function create({
    host,
    getSpaceInfo,
    getFolders,
    hasDuplicateInSpace,
    onImportBatch,
    onConcurrentDemo,
    onAuthChanged,
    onFeedback
  }) {
    let auth = loadAuth();
    let sessionAlertDismissed = false;
    let opener = null;
    let pendingIntent = null; /* null | { type: 'sync' | 'enableAuto', file, callback } */
    let currentSection = 'headquarters';
    let targetFolderId = null;

    /* Dialog UI internal state */
    let viewMode = 'bind'; /* 'bind' | 'grant' | 'import' | 'confirm-unbind' */
    let previousModeBeforeConfirm = 'import';
    let bindTab = 'qr'; /* 'qr' | 'manual' */
    let importTab = 'select'; /* 'select' | 'link' */
    let secretVisible = false;
    let botIdDraft = '';
    let secretDraft = '';
    let bindError = '';
    let bindNotice = '';
    let grantNotice = '';
    let searchQuery = '';
    let refreshedJustNow = false;
    let selectedRemoteIds = new Set();
    let autoUpdateChecked = false;
    let linkUrlDraft = '';
    let linkNameDraft = '';
    let linkError = '';
    let moreMenuOpen = false;
    let folderMenuOpen = false;
    const collapsedFolderIds = new Set();

    function persistAuth() {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(auth)); } catch (_) { /* ignore */ }
    }

    function setAuthStatus(status, botId) {
      auth = { status, botId: botId !== undefined ? botId : auth.botId };
      if (status === 'authorized') sessionAlertDismissed = false;
      if (status === 'auth_expired' || status === 'credential_expired') sessionAlertDismissed = false;
      persistAuth();
      onAuthChanged?.(auth);
    }

    function isAuthorized() {
      return auth.status === 'authorized';
    }

    function isPassivelyExpired() {
      return auth.status === 'auth_expired' || auth.status === 'credential_expired';
    }

    function alertMessage() {
      return auth.status === 'credential_expired'
        ? '企微机器人凭证已失效'
        : '企微授权已失效';
    }

    function shouldShowAlert(hasSelfAutoSyncDocs) {
      return Boolean(hasSelfAutoSyncDocs) && isPassivelyExpired() && !sessionAlertDismissed;
    }

    function dismissAlertForSession() {
      sessionAlertDismissed = true;
      onAuthChanged?.(auth);
    }

    const dialog = document.createElement('dialog');
    dialog.className = 'library-wecom-dialog';
    dialog.tabIndex = -1;
    dialog.setAttribute('aria-labelledby', 'libraryWecomDialogTitle');
    host.appendChild(dialog);

    function updateOverlayTableThumb(wrap) {
      const shell = wrap?.closest?.('.wecom-doc-shell');
      const thumb = shell?.querySelector?.('.wecom-doc-scroll-thumb');
      if (!wrap || !thumb) return;
      const maxScroll = wrap.scrollHeight - wrap.clientHeight;
      if (maxScroll <= 1) {
        thumb.hidden = true;
        return;
      }
      thumb.hidden = false;
      const headerOffset = 36;
      const bottomInset = 4;
      const trackHeight = Math.max(24, wrap.clientHeight - headerOffset - bottomInset);
      const thumbHeight = Math.max(28, Math.round(trackHeight * (wrap.clientHeight / wrap.scrollHeight)));
      const travel = Math.max(0, trackHeight - thumbHeight);
      const y = Math.round((wrap.scrollTop / maxScroll) * travel);
      thumb.style.height = `${thumbHeight}px`;
      thumb.style.transform = `translateY(${y}px)`;
    }

    const scrollTimers = new WeakMap();
    dialog.addEventListener('scroll', event => {
      const pane = event.target;
      if (!pane?.classList) return;
      if (pane.classList.contains('wecom-doc-table-wrap')) {
        updateOverlayTableThumb(pane);
        const shell = pane.closest('.wecom-doc-shell');
        if (shell) {
          shell.classList.add('is-scrolling');
          clearTimeout(scrollTimers.get(shell));
          scrollTimers.set(shell, setTimeout(() => shell.classList.remove('is-scrolling'), 650));
        }
        return;
      }
      pane.classList.add('is-scrolling');
      clearTimeout(scrollTimers.get(pane));
      scrollTimers.set(pane, setTimeout(() => pane.classList.remove('is-scrolling'), 650));
    }, { capture: true, passive: true });

    function modeForCurrentAuth() {
      if (auth.status === 'unbound' || auth.status === 'credential_expired') return 'bind';
      if (auth.status === 'unauthorized' || auth.status === 'auth_expired') return 'grant';
      return 'import';
    }

    function currentDestinationLabel() {
      const space = getSpaceInfo?.(currentSection) || { label: '团队资料库' };
      if (!targetFolderId) return space.label;
      const folders = getFolders?.(currentSection) || [];
      const byId = new Map(folders.map(item => [item.id, item]));
      const names = [];
      let cur = byId.get(targetFolderId);
      const seen = new Set();
      while (cur && !seen.has(cur.id)) {
        seen.add(cur.id);
        names.unshift(cur.name);
        cur = cur.parentId ? byId.get(cur.parentId) : null;
      }
      return names.length ? `${space.label} / ${names.join(' / ')}` : space.label;
    }

    function filteredCatalog() {
      const q = searchQuery.trim().toLowerCase();
      return q ? remoteCatalog.filter(doc => doc.name.toLowerCase().includes(q)) : remoteCatalog;
    }

    function renderBindView() {
      const isQr = bindTab === 'qr';
      return `
        <header class="wecom-dialog-head">
          <div class="wecom-dialog-title-group">
            <div class="wecom-dialog-title-row">
              <h2 id="libraryWecomDialogTitle">授权企业微信文档</h2>
              <button type="button" class="wecom-guide-link" data-wecom-guide><span>操作指引</span>${icons.external}</button>
            </div>
            <p class="wecom-dialog-subtitle">绑定企微智能机器人后即可导入并同步企业微信文档</p>
          </div>
          <div class="wecom-dialog-head-actions">
            <button type="button" class="wecom-icon-btn" data-wecom-close aria-label="关闭弹窗">${icons.close}</button>
          </div>
        </header>
        <div class="wecom-dialog-tabs library-tabs" role="tablist" aria-label="绑定方式">
          <button type="button" role="tab" data-wecom-bind-tab="qr" aria-selected="${isQr}">扫码授权</button>
          <button type="button" role="tab" data-wecom-bind-tab="manual" aria-selected="${!isQr}">手动填写凭证</button>
        </div>
        ${isQr ? `
          <div class="wecom-dialog-body wecom-qr-body">
            <button type="button" class="wecom-qr-card" data-wecom-scan-qr aria-label="点击演示使用企业微信扫码完成绑定与授权" title="点击演示扫码完成授权">
              <img src="assets/scheduled-channel-qr.png" width="176" height="176" alt="企业微信机器人授权二维码">
              <span class="wecom-qr-center-badge">${wecomQrBadge}</span>
            </button>
            <p class="wecom-qr-prompt">请使用企业微信扫描二维码，创建或绑定智能机器人</p>
            <p class="wecom-qr-subhint">已有 Bot ID 与 Secret？可切换<button type="button" class="wecom-inline-link" data-wecom-bind-tab="manual">「手动填写凭证」</button></p>
            ${bindNotice ? `<p class="wecom-inline-notice" role="status">${escape(bindNotice)}</p>` : ''}
          </div>
        ` : `
          <form class="wecom-manual-form" data-wecom-manual-form novalidate>
            <div class="wecom-dialog-body wecom-form-body">
              <div class="wecom-field">
                <div class="wecom-field-label-row">
                  <label for="wecomBotIdInput">Bot ID <span class="wecom-required" aria-hidden="true">*</span></label>
                  <button type="button" class="wecom-inline-link" data-wecom-fill-sample>填入示例凭证</button>
                </div>
                <input id="wecomBotIdInput" class="wecom-input" name="botId" autocomplete="off" placeholder="请输入企业微信智能机器人的 Bot ID" value="${escape(botIdDraft)}" required>
              </div>
              <div class="wecom-field">
                <label for="wecomSecretInput">Secret <span class="wecom-required" aria-hidden="true">*</span></label>
                <div class="wecom-secret-wrap">
                  <input id="wecomSecretInput" class="wecom-input" name="secret" type="${secretVisible ? 'text' : 'password'}" autocomplete="off" placeholder="请输入机器人的 Secret" value="${escape(secretDraft)}" required>
                  <button type="button" class="wecom-secret-toggle" data-wecom-toggle-secret aria-label="${secretVisible ? '隐藏密钥' : '显示密钥'}" title="${secretVisible ? '隐藏密钥' : '显示密钥'}">${secretVisible ? icons.eyeOff : icons.eye}</button>
                </div>
                <small class="wecom-field-help">可在企业微信「智能机器人」配置页获取 Bot ID 与 Secret</small>
              </div>
              ${bindError ? `<p class="wecom-form-error" role="alert">${escape(bindError)}</p>` : ''}
              ${bindNotice ? `<p class="wecom-inline-notice" role="status">${escape(bindNotice)}</p>` : ''}
            </div>
            <footer class="wecom-dialog-footer">
              <div class="wecom-footer-actions">
                <button type="button" class="ds-button" data-wecom-close>取消</button>
                <button type="submit" class="ds-button primary">立即授权</button>
              </div>
            </footer>
          </form>
        `}`;
    }

    function renderHeadMenuButton() {
      return `
        <div class="wecom-more-wrap">
          <button type="button" class="wecom-icon-btn" data-wecom-more aria-label="更多账号操作" aria-haspopup="menu" aria-expanded="${moreMenuOpen}">${icons.more}</button>
          <div class="compact-action-menu wecom-more-menu" role="menu" ${moreMenuOpen ? '' : 'hidden'}>
            <button type="button" class="row-menu-item danger" role="menuitem" data-wecom-request-unbind>${icons.unlink}<span>解除绑定</span></button>
          </div>
        </div>`;
    }

    function renderGrantView() {
      const expired = auth.status === 'auth_expired';
      return `
        <header class="wecom-dialog-head">
          <div class="wecom-dialog-title-group">
            <h2 id="libraryWecomDialogTitle">导入企业微信文档</h2>
          </div>
          <div class="wecom-dialog-head-actions">
            ${renderHeadMenuButton()}
            <button type="button" class="wecom-icon-btn" data-wecom-close aria-label="关闭弹窗">${icons.close}</button>
          </div>
        </header>
        <div class="wecom-dialog-body wecom-grant-body">
          <div class="wecom-grant-illus">${wecomLockIllustration}</div>
          <h3 class="wecom-grant-title">${expired ? '企业微信文档授权已到期' : '请先完成企业微信文档授权'}</h3>
          <p class="wecom-grant-desc">前往企业微信完成文档访问授权后，返回点击「我已授权」即可${pendingIntent ? '恢复同步' : '导入'}</p>
          ${grantNotice ? `<p class="wecom-inline-notice" role="status">${escape(grantNotice)}</p>` : ''}
        </div>
        <footer class="wecom-dialog-footer">
          <div class="wecom-footer-actions">
            <button type="button" class="ds-button" data-wecom-confirm-granted>我已授权</button>
            <button type="button" class="ds-button primary wecom-grant-btn" data-wecom-open-grant><span>前往授权</span>${icons.external}</button>
          </div>
        </footer>`;
    }

    function renderUnbindConfirmView() {
      return `
        <header class="wecom-dialog-head">
          <div class="wecom-dialog-title-group">
            <h2 id="libraryWecomDialogTitle">解除绑定企业微信机器人？</h2>
          </div>
          <div class="wecom-dialog-head-actions">
            <button type="button" class="wecom-icon-btn" data-wecom-cancel-unbind aria-label="返回">${icons.close}</button>
          </div>
        </header>
        <div class="wecom-dialog-body wecom-confirm-body">
          <p>解除绑定（<code>${escape(auth.botId)}</code>）后，已导入的企微文档将保留当前快照版本并停止自动更新。同一人重新绑定后可自动恢复同步。</p>
        </div>
        <footer class="wecom-dialog-footer">
          <div class="wecom-footer-actions">
            <button type="button" class="ds-button" data-wecom-cancel-unbind>取消</button>
            <button type="button" class="ds-button destructive" data-wecom-confirm-unbind>解除绑定</button>
          </div>
        </footer>`;
    }

    function renderDestinationPicker() {
      const space = getSpaceInfo?.(currentSection) || { label: '团队资料库' };
      const folders = getFolders?.(currentSection) || [];
      if (targetFolderId && !folders.some(folder => folder.id === targetFolderId)) {
        targetFolderId = null;
      }
      const childrenByParent = new Map();
      for (const folder of folders) {
        const key = folder.parentId || '';
        if (!childrenByParent.has(key)) childrenByParent.set(key, []);
        childrenByParent.get(key).push(folder);
      }
      const rows = [];
      function walk(id, name, depth) {
        const children = childrenByParent.get(id) || [];
        const hasChildren = children.length > 0;
        const expanded = !collapsedFolderIds.has(id);
        rows.push({ id, name, depth, hasChildren, expanded });
        if (hasChildren && expanded) {
          for (const child of children) walk(child.id, child.name, depth + 1);
        }
      }
      walk('', space.label, 0);

      return `
        <div class="wecom-destination-bar">
          <span class="wecom-destination-label">导入位置</span>
          <div class="wecom-folder-picker">
            <button type="button" class="wecom-folder-trigger" data-wecom-folder-trigger aria-haspopup="menu" aria-expanded="${folderMenuOpen}">
              ${icons.folder}
              <span class="wecom-folder-current">${escape(currentDestinationLabel())}</span>
              ${icons.chevronDown}
            </button>
            <div class="compact-action-menu wecom-folder-menu" role="menu" aria-label="选择导入目录" ${folderMenuOpen ? '' : 'hidden'}>
              ${rows.map(opt => {
                const checked = (targetFolderId || '') === opt.id;
                const toggleBtn = opt.hasChildren
                  ? `<button type="button" class="wecom-folder-disclose" data-wecom-folder-toggle="${escape(opt.id)}" aria-expanded="${opt.expanded}" aria-label="${opt.expanded ? '收起' : '展开'} ${escape(opt.name)} 子文件夹">${icons.chevronDown}</button>`
                  : '';
                return `<div class="row-menu-item wecom-folder-item" role="menuitemradio" tabindex="0" aria-checked="${checked}" data-wecom-folder-option="${escape(opt.id)}" style="--folder-depth:${opt.depth}">
                  ${icons.folder}
                  <span class="wecom-folder-item-name">${escape(opt.name)}</span>
                  ${toggleBtn}
                  <span class="wecom-folder-check" aria-hidden="true">${checked ? icons.check : ''}</span>
                </div>`;
              }).join('')}
            </div>
          </div>
        </div>`;
    }

    function renderImportView() {
      const isSelect = importTab === 'select';
      const docs = filteredCatalog();
      const count = selectedRemoteIds.size;
      const limitReached = count >= MAX_BATCH_SELECT;
      return `
        <header class="wecom-dialog-head">
          <div class="wecom-dialog-title-group">
            <h2 id="libraryWecomDialogTitle">导入企业微信文档</h2>
          </div>
          <div class="wecom-dialog-head-actions">
            ${renderHeadMenuButton()}
            <button type="button" class="wecom-icon-btn" data-wecom-close aria-label="关闭弹窗">${icons.close}</button>
          </div>
        </header>
        ${renderDestinationPicker()}
        <div class="wecom-dialog-tabs library-tabs" role="tablist" aria-label="导入方式">
          <button type="button" role="tab" data-wecom-import-tab="select" aria-selected="${isSelect}">选择文档</button>
          <button type="button" role="tab" data-wecom-import-tab="link" aria-selected="${!isSelect}">通过链接导入</button>
        </div>
        ${isSelect ? `
          <div class="wecom-dialog-body wecom-select-body">
            <p class="wecom-select-hint">仅展示近期访问的企微文档与表格，未找到可切换<button type="button" class="wecom-inline-link" data-wecom-import-tab="link">「通过链接导入」</button></p>
            <div class="wecom-select-toolbar">
              <label class="wecom-search-box">
                ${icons.search}
                <input type="search" data-wecom-search placeholder="搜索文档名称" aria-label="搜索文档名称" value="${escape(searchQuery)}" autocomplete="off">
              </label>
              <button type="button" class="wecom-refresh-btn" data-wecom-refresh aria-label="刷新文档列表" data-tooltip="${refreshedJustNow ? '已刷新最新列表' : '刷新列表'}" data-tooltip-placement="top">${icons.refresh}</button>
            </div>
            <div class="wecom-doc-shell">
              <div class="wecom-doc-table-wrap" role="region" aria-label="近期访问的企微文档">
                ${docs.length ? `
                  <table class="wecom-doc-table">
                    <thead>
                      <tr>
                        <th scope="col" class="wecom-doc-th-name">
                          <label class="wecom-doc-head-label">
                            <input type="checkbox" class="ds-checkbox" data-wecom-select-all aria-label="选择当前列表全部文档">
                            <span>文档名称</span>
                          </label>
                        </th>
                        <th scope="col">最近查看</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${docs.map(doc => {
                        const checked = selectedRemoteIds.has(doc.remoteId);
                        const disabled = !checked && limitReached;
                        return `<tr class="${checked ? 'is-selected' : ''}">
                          <td>
                            <label class="wecom-doc-row-label${disabled ? ' is-disabled' : ''}">
                              <input type="checkbox" class="ds-checkbox" data-wecom-doc-check="${escape(doc.remoteId)}" ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''}>
                              ${wecomTypeIcon(doc.wecomKind)}
                              <span class="wecom-doc-row-title" title="${escape(doc.name)}">${escape(doc.name)}</span>
                            </label>
                          </td>
                          <td class="wecom-doc-time">${escape(refreshedJustNow && doc.recentLabel.startsWith('今天') ? '刚刚' : doc.recentLabel)}</td>
                        </tr>`;
                      }).join('')}
                    </tbody>
                  </table>
                ` : `<p class="wecom-doc-empty">未找到包含“${escape(searchQuery)}”的文档，可切换「通过链接导入」</p>`}
              </div>
              <span class="wecom-doc-scroll-thumb" aria-hidden="true" hidden></span>
            </div>
          </div>
          <footer class="wecom-dialog-footer wecom-import-footer">
            <label class="wecom-autosync-toggle">
              <input type="checkbox" role="switch" data-wecom-autosync ${autoUpdateChecked ? 'checked' : ''}>
              <span class="wecom-autosync-copy">
                <strong>自动更新</strong>
                <small>限 20 篇/人/日，静态文档建议关闭</small>
              </span>
            </label>
            <div class="wecom-footer-actions">
              <span class="wecom-select-counter" aria-live="polite">已选 ${count} / ${MAX_BATCH_SELECT}</span>
              <button type="button" class="ds-button" data-wecom-close>取消</button>
              <button type="button" class="ds-button primary" data-wecom-submit-batch ${count === 0 ? 'disabled' : ''}>立即导入${count > 0 ? ` (${count})` : ''}</button>
            </div>
          </footer>
        ` : `
          <form class="wecom-link-form" data-wecom-link-form novalidate>
            <div class="wecom-dialog-body wecom-form-body">
              <div class="wecom-field">
                <div class="wecom-field-label-row">
                  <label for="wecomLinkUrlInput">企微文档链接 <span class="wecom-required" aria-hidden="true">*</span></label>
                  <button type="button" class="wecom-inline-link" data-wecom-fill-link>填入示例链接</button>
                </div>
                <input id="wecomLinkUrlInput" class="wecom-input" name="wecomUrl" autocomplete="off" placeholder="请粘贴企业微信文档分享链接，如 https://doc.weixin.qq.com/doc/..." value="${escape(linkUrlDraft)}" required>
              </div>
              <div class="wecom-field">
                <label for="wecomLinkNameInput">文档名称 <span class="wecom-required" aria-hidden="true">*</span></label>
                <input id="wecomLinkNameInput" class="wecom-input" name="docName" maxlength="120" autocomplete="off" placeholder="请输入导入后的文档展示名称" value="${escape(linkNameDraft)}" required>
              </div>
              ${linkError ? `<p class="wecom-form-error" role="alert">${escape(linkError)}</p>` : ''}
            </div>
            <footer class="wecom-dialog-footer wecom-import-footer">
              <label class="wecom-autosync-toggle">
                <input type="checkbox" role="switch" data-wecom-autosync ${autoUpdateChecked ? 'checked' : ''}>
                <span class="wecom-autosync-copy">
                  <strong>自动更新</strong>
                  <small>限 20 篇/人/日，静态文档建议关闭</small>
                </span>
              </label>
              <div class="wecom-footer-actions">
                <button type="button" class="ds-button" data-wecom-close>取消</button>
                <button type="submit" class="ds-button primary">立即导入</button>
              </div>
            </footer>
          </form>
        `}`;
    }

    let activeSizeAnimation = null;

    function stopDialogSizeAnimation() {
      if (activeSizeAnimation) {
        try { activeSizeAnimation.cancel(); } catch (_) { /* ignore */ }
        activeSizeAnimation = null;
      }
      dialog.classList.remove('is-animating-size');
    }

    function prefersReducedMotion() {
      return Boolean(root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    }

    function renderDialog(options = false) {
      const opts = typeof options === 'boolean'
        ? { preserveSearchFocus: options, animateSize: true, tabSwitch: false }
        : { preserveSearchFocus: false, animateSize: true, tabSwitch: false, ...options };

      const canAnimate = opts.animateSize
        && dialog.open
        && typeof dialog.animate === 'function'
        && typeof dialog.getBoundingClientRect === 'function'
        && !prefersReducedMotion();

      const prevHeight = canAnimate ? dialog.getBoundingClientRect().height : 0;
      stopDialogSizeAnimation();

      dialog.dataset.mode = viewMode;
      if (viewMode === 'bind') dialog.innerHTML = renderBindView();
      else if (viewMode === 'grant') dialog.innerHTML = renderGrantView();
      else if (viewMode === 'confirm-unbind') dialog.innerHTML = renderUnbindConfirmView();
      else {
        dialog.innerHTML = renderImportView();
        syncSelectAllCheckbox();
      }

      if (opts.tabSwitch && !prefersReducedMotion()) {
        dialog.querySelector('.wecom-dialog-body')?.classList.add('is-tab-entering');
      }

      if (canAnimate && prevHeight > 0) {
        const nextHeight = dialog.getBoundingClientRect().height;
        if (nextHeight > 0 && Math.abs(nextHeight - prevHeight) > 1) {
          dialog.classList.add('is-animating-size');
          const anim = dialog.animate(
            [{ height: `${prevHeight}px` }, { height: `${nextHeight}px` }],
            { duration: 240, easing: 'cubic-bezier(0.22, 0.68, 0, 1)' }
          );
          activeSizeAnimation = anim;
          const cleanup = () => {
            if (activeSizeAnimation === anim) {
              activeSizeAnimation = null;
              dialog.classList.remove('is-animating-size');
            }
          };
          anim.onfinish = cleanup;
          anim.oncancel = cleanup;
        }
      }

      if (opts.preserveSearchFocus) {
        const searchInput = dialog.querySelector('[data-wecom-search]');
        if (searchInput) {
          searchInput.focus();
          const len = searchInput.value.length;
          try { searchInput.setSelectionRange(len, len); } catch (_) { /* ignore */ }
        }
      }
    }

    function closeDialog(restoreFocus = true) {
      stopDialogSizeAnimation();
      moreMenuOpen = false;
      folderMenuOpen = false;
      pendingIntent = null;
      if (dialog.open) dialog.close();
      if (restoreFocus && opener) {
        opener.focus?.({ preventScroll: true });
      }
      opener = null;
    }

    function openDialog({ section = 'headquarters', folderId = null, trigger = null, intent = null } = {}) {
      currentSection = section;
      targetFolderId = folderId || null;
      opener = trigger;
      pendingIntent = intent;
      moreMenuOpen = false;
      folderMenuOpen = false;
      bindError = '';
      bindNotice = '';
      grantNotice = '';
      linkError = '';
      searchQuery = '';
      refreshedJustNow = false;
      /* Per PRD: 自动更新开关每次打开默认关闭，仅对本次新导入文档生效 */
      autoUpdateChecked = false;
      selectedRemoteIds = new Set();
      importTab = 'select';
      viewMode = modeForCurrentAuth();
      renderDialog({ animateSize: false });
      if (!dialog.open) dialog.showModal();
      dialog.focus?.({ preventScroll: true });
    }

    function completeAuthorizationAndProceed() {
      setAuthStatus('authorized');
      if (pendingIntent?.callback) {
        const cb = pendingIntent.callback;
        closeDialog(true);
        cb();
        return;
      }
      viewMode = 'import';
      renderDialog();
      dialog.focus?.({ preventScroll: true });
    }

    function buildImportTaskFromDoc(doc) {
      if (doc.failReason) {
        return {
          name: doc.name,
          wecomKind: doc.wecomKind,
          wecomUrl: doc.wecomUrl,
          size: doc.size,
          outcome: 'error',
          reason: doc.failReason
        };
      }
      const duplicated = hasDuplicateInSpace?.(currentSection, doc.wecomUrl, doc.name);
      if (duplicated) {
        return {
          name: doc.name,
          wecomKind: doc.wecomKind,
          wecomUrl: doc.wecomUrl,
          size: doc.size,
          outcome: 'skipped',
          reason: '当前资料库已存在该文档'
        };
      }
      return {
        name: doc.name,
        wecomKind: doc.wecomKind,
        wecomUrl: doc.wecomUrl,
        size: doc.size || 16800,
        content: doc.content,
        section: currentSection,
        parentId: targetFolderId || null,
        wecomAutoSync: autoUpdateChecked,
        outcome: 'success'
      };
    }

    function validateLinkInput(rawUrl, rawName) {
      const url = rawUrl.trim();
      const name = rawName.trim();
      if (!url) return { error: '请粘贴企业微信文档分享链接' };
      if (!/^https?:\/\/(doc\.weixin\.qq\.com|work\.weixin\.qq\.com)\/\S+/i.test(url)) {
        return { error: '链接格式有误，请粘贴有效的企业微信文档或表格链接（doc.weixin.qq.com）' };
      }
      if (/\/(slide|form|mind|collect|wedrive)\b|\.(pdf|pptx?|docx?|zip)(\?|$)/i.test(url)) {
        return { error: '暂不支持该类型，仅支持导入企业微信在线文档和表格' };
      }
      if (!name) return { error: '请输入导入后的文档展示名称' };
      if (hasDuplicateInSpace?.(currentSection, url, name)) {
        return { error: '当前资料库已存在同链接或同名企微文档，无需重复导入' };
      }
      const isSheet = /\/sheet\/|sheet/i.test(url);
      return {
        url,
        name,
        wecomKind: isSheet ? 'sheet' : 'doc',
        content: isSheet
          ? `# ${name}\n\n| 指标项 | 本周数值 | 上周对比 | 备注 |\n| --- | --- | --- | --- |\n| 门店标准执行达标率 | 96.5% | +1.8% | 由企业微信表格同步 |\n| 重点待整改项闭环率 | 100% | 持平 | 已按期复核 |\n`
          : `# ${name}\n\n## 文档摘要\n本资料通过企业微信链接导入，保留导入时刻的只读快照内容。\n\n## 执行要点\n- 请各门店值班经理对照最新标准落实日常核查。\n- 原文档如有修订，导入人可在列表菜单执行「立即更新」或开启每日自动更新。\n`
      };
    }

    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      if (moreMenuOpen || folderMenuOpen) {
        const restoreFolderTrigger = folderMenuOpen;
        moreMenuOpen = false;
        folderMenuOpen = false;
        renderDialog();
        if (restoreFolderTrigger) dialog.querySelector('[data-wecom-folder-trigger]')?.focus();
        return;
      }
      closeDialog(true);
    });

    dialog.addEventListener('keydown', event => {
      if ((event.key === 'Enter' || event.key === ' ') && event.target?.matches?.('[data-wecom-folder-option]')) {
        event.preventDefault();
        targetFolderId = event.target.dataset.wecomFolderOption || null;
        folderMenuOpen = false;
        renderDialog();
        dialog.querySelector('[data-wecom-folder-trigger]')?.focus();
      }
    });

    dialog.addEventListener('input', event => {
      const target = event.target;
      if (target.matches('[data-wecom-search]')) {
        searchQuery = target.value;
        renderDialog(true);
        return;
      }
      if (target.name === 'botId') {
        botIdDraft = target.value;
        bindError = '';
      } else if (target.name === 'secret') {
        secretDraft = target.value;
        bindError = '';
      } else if (target.name === 'wecomUrl') {
        linkUrlDraft = target.value;
        linkError = '';
        /* Auto-suggest title when pasting a known catalog URL and name is blank (PRD P1 optimization). */
        const matched = remoteCatalog.find(item => item.wecomUrl === linkUrlDraft.trim());
        if (matched && !linkNameDraft.trim()) {
          linkNameDraft = matched.name;
          const nameInput = dialog.querySelector('#wecomLinkNameInput');
          if (nameInput) nameInput.value = linkNameDraft;
        }
      } else if (target.name === 'docName') {
        linkNameDraft = target.value;
        linkError = '';
      }
    });

    function syncSelectAllCheckbox() {
      const selectAllBox = dialog.querySelector('[data-wecom-select-all]');
      if (!selectAllBox) return;
      const docs = filteredCatalog();
      const selectedInView = docs.filter(doc => selectedRemoteIds.has(doc.remoteId)).length;
      const outsideCount = selectedRemoteIds.size - selectedInView;
      const availableSlots = MAX_BATCH_SELECT - outsideCount;
      if (!docs.length || availableSlots <= 0) {
        selectAllBox.checked = false;
        selectAllBox.indeterminate = false;
        selectAllBox.disabled = true;
        return;
      }
      selectAllBox.disabled = false;
      const allSelected = selectedInView === docs.length;
      selectAllBox.checked = allSelected;
      selectAllBox.indeterminate = selectedInView > 0 && !allSelected;
    }

    function syncBatchSelectionDom() {
      const count = selectedRemoteIds.size;
      const limitReached = count >= MAX_BATCH_SELECT;
      dialog.querySelectorAll('[data-wecom-doc-check]').forEach(box => {
        const checked = selectedRemoteIds.has(box.dataset.wecomDocCheck);
        const disabled = !checked && limitReached;
        box.checked = checked;
        box.disabled = disabled;
        box.closest('tr')?.classList.toggle('is-selected', checked);
        box.closest('.wecom-doc-row-label')?.classList.toggle('is-disabled', disabled);
      });
      syncSelectAllCheckbox();
      const counter = dialog.querySelector('.wecom-select-counter');
      if (counter) counter.textContent = `已选 ${count} / ${MAX_BATCH_SELECT}`;
      const submitBtn = dialog.querySelector('[data-wecom-submit-batch]');
      if (submitBtn) {
        submitBtn.disabled = count === 0;
        submitBtn.textContent = `立即导入${count > 0 ? ` (${count})` : ''}`;
      }
    }

    dialog.addEventListener('change', event => {
      const target = event.target;
      if (target.matches('[data-wecom-select-all]')) {
        const docs = filteredCatalog();
        const selectedInView = docs.filter(doc => selectedRemoteIds.has(doc.remoteId)).length;
        const outsideCount = selectedRemoteIds.size - selectedInView;
        const maxInView = Math.min(docs.length, Math.max(0, MAX_BATCH_SELECT - outsideCount));
        if (selectedInView >= maxInView && maxInView > 0) {
          for (const doc of docs) selectedRemoteIds.delete(doc.remoteId);
        } else {
          for (const doc of docs) {
            if (selectedRemoteIds.size >= MAX_BATCH_SELECT) break;
            selectedRemoteIds.add(doc.remoteId);
          }
        }
        syncBatchSelectionDom();
        return;
      }
      if (target.matches('[data-wecom-doc-check]')) {
        const id = target.dataset.wecomDocCheck;
        if (target.checked) {
          if (selectedRemoteIds.size < MAX_BATCH_SELECT) selectedRemoteIds.add(id);
        } else {
          selectedRemoteIds.delete(id);
        }
        syncBatchSelectionDom();
        return;
      }
      if (target.matches('[data-wecom-autosync]')) {
        autoUpdateChecked = target.checked;
      }
    });

    dialog.addEventListener('submit', event => {
      if (event.target.matches('[data-wecom-manual-form]')) {
        event.preventDefault();
        const botId = botIdDraft.trim();
        const secret = secretDraft.trim();
        if (!botId || !secret) {
          bindError = !botId ? '请输入企业微信智能机器人的 Bot ID' : '请输入机器人的 Secret';
          renderDialog();
          dialog.querySelector(!botId ? '#wecomBotIdInput' : '#wecomSecretInput')?.focus();
          return;
        }
        /* Manual credential binding transitions to ② 待授权 to verify document access permission. */
        setAuthStatus('unauthorized', botId);
        grantNotice = '智能机器人已绑定，请前往企业微信确认开通文档访问权限。';
        viewMode = 'grant';
        renderDialog();
        dialog.querySelector('[data-wecom-open-grant]')?.focus();
        return;
      }
      if (event.target.matches('[data-wecom-link-form]')) {
        event.preventDefault();
        const result = validateLinkInput(linkUrlDraft, linkNameDraft);
        if (result.error) {
          /* Per PRD: 链接导入提交时若重复或校验不通过，不关闭弹窗，弹窗内提示具体原因 */
          linkError = result.error;
          renderDialog();
          dialog.querySelector(!linkUrlDraft.trim() || result.error.includes('链接') ? '#wecomLinkUrlInput' : '#wecomLinkNameInput')?.focus();
          return;
        }
        const task = {
          name: result.name,
          wecomKind: result.wecomKind,
          wecomUrl: result.url,
          size: new Blob([result.content]).size,
          content: result.content,
          section: currentSection,
          parentId: targetFolderId || null,
          wecomAutoSync: autoUpdateChecked,
          outcome: 'success'
        };
        const savedTrigger = opener;
        closeDialog(false);
        onImportBatch?.([task], {
          section: currentSection,
          parentId: targetFolderId || null,
          destinationLabel: currentDestinationLabel(),
          opener: savedTrigger
        });
      }
    });

    dialog.addEventListener('click', event => {
      /* Dismiss dropdown menus inside dialog when clicking outside them */
      if (moreMenuOpen && !event.target.closest('.wecom-more-wrap')) {
        moreMenuOpen = false;
        renderDialog();
      }
      if (folderMenuOpen && !event.target.closest('.wecom-folder-picker')) {
        folderMenuOpen = false;
        renderDialog();
      }

      if (event.target === dialog) {
        const rect = dialog.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
          closeDialog(true);
        }
        return;
      }

      if (event.target.closest('[data-wecom-close]')) {
        closeDialog(true);
        return;
      }
      if (event.target.closest('[data-wecom-guide]')) {
        bindNotice = '已在新窗口打开《企业微信智能机器人配置与文档导入操作手册》。';
        renderDialog();
        return;
      }
      const bindTabBtn = event.target.closest('[data-wecom-bind-tab]');
      if (bindTabBtn) {
        const nextTab = bindTabBtn.dataset.wecomBindTab;
        if (nextTab === bindTab) return;
        bindTab = nextTab;
        bindError = '';
        bindNotice = '';
        renderDialog({ tabSwitch: true });
        dialog.querySelector(`[data-wecom-bind-tab="${bindTab}"]`)?.focus({ preventScroll: true });
        return;
      }
      if (event.target.closest('[data-wecom-scan-qr]')) {
        /* QR scan binds bot and grants permissions synchronously (per PRD Table 1). */
        setAuthStatus('authorized', 'bot_miaoshou_8842');
        onFeedback?.('扫码绑定成功，已完成企业微信文档授权');
        completeAuthorizationAndProceed();
        return;
      }
      if (event.target.closest('[data-wecom-fill-sample]')) {
        botIdDraft = 'bot_kaotang_hq_01';
        secretDraft = 'sec_9f82a7c4e1b04d3a8821';
        bindError = '';
        renderDialog();
        dialog.querySelector('[data-wecom-manual-form] [type="submit"]')?.focus();
        return;
      }
      if (event.target.closest('[data-wecom-toggle-secret]')) {
        secretVisible = !secretVisible;
        renderDialog();
        dialog.querySelector('[data-wecom-toggle-secret]')?.focus();
        return;
      }
      if (event.target.closest('[data-wecom-more]')) {
        moreMenuOpen = !moreMenuOpen;
        folderMenuOpen = false;
        renderDialog();
        if (moreMenuOpen) dialog.querySelector('[data-wecom-request-unbind]')?.focus();
        return;
      }
      if (event.target.closest('[data-wecom-request-unbind]')) {
        moreMenuOpen = false;
        previousModeBeforeConfirm = viewMode;
        viewMode = 'confirm-unbind';
        renderDialog();
        dialog.querySelector('[data-wecom-cancel-unbind]')?.focus();
        return;
      }
      if (event.target.closest('[data-wecom-cancel-unbind]')) {
        viewMode = previousModeBeforeConfirm;
        renderDialog();
        dialog.querySelector('[data-wecom-more]')?.focus();
        return;
      }
      if (event.target.closest('[data-wecom-confirm-unbind]')) {
        setAuthStatus('unbound', '');
        botIdDraft = '';
        secretDraft = '';
        bindTab = 'qr';
        bindNotice = '已解除机器人绑定，存量企微文档已保留当前版本并暂停自动更新。';
        viewMode = 'bind';
        renderDialog();
        dialog.querySelector('[data-wecom-scan-qr]')?.focus();
        return;
      }
      if (event.target.closest('[data-wecom-open-grant]')) {
        grantNotice = '已打开企业微信客户端授权确认页，授权完成后请点击下方「我已授权」。';
        renderDialog();
        dialog.querySelector('[data-wecom-confirm-granted]')?.focus();
        return;
      }
      if (event.target.closest('[data-wecom-confirm-granted]')) {
        onFeedback?.('企业微信文档授权校验通过，已恢复同步');
        completeAuthorizationAndProceed();
        return;
      }
      if (event.target.closest('[data-wecom-folder-trigger]')) {
        folderMenuOpen = !folderMenuOpen;
        moreMenuOpen = false;
        renderDialog();
        if (folderMenuOpen) dialog.querySelector('.wecom-folder-menu [aria-checked="true"]')?.focus();
        return;
      }
      const folderToggle = event.target.closest('[data-wecom-folder-toggle]');
      if (folderToggle) {
        const toggleId = folderToggle.dataset.wecomFolderToggle ?? '';
        if (collapsedFolderIds.has(toggleId)) collapsedFolderIds.delete(toggleId);
        else collapsedFolderIds.add(toggleId);
        renderDialog();
        dialog.querySelector(`[data-wecom-folder-toggle="${CSS.escape(toggleId)}"]`)?.focus();
        return;
      }
      const folderOption = event.target.closest('[data-wecom-folder-option]');
      if (folderOption) {
        targetFolderId = folderOption.dataset.wecomFolderOption || null;
        folderMenuOpen = false;
        renderDialog();
        dialog.querySelector('[data-wecom-folder-trigger]')?.focus();
        return;
      }
      const importTabBtn = event.target.closest('[data-wecom-import-tab]');
      if (importTabBtn) {
        const nextTab = importTabBtn.dataset.wecomImportTab;
        if (nextTab === importTab) return;
        importTab = nextTab;
        linkError = '';
        renderDialog({ tabSwitch: true });
        dialog.querySelector(`[data-wecom-import-tab="${importTab}"]`)?.focus({ preventScroll: true });
        return;
      }
      if (event.target.closest('[data-wecom-refresh]')) {
        refreshedJustNow = true;
        renderDialog();
        const btn = dialog.querySelector('[data-wecom-refresh]');
        btn?.classList.add('is-spinning');
        btn?.focus();
        setTimeout(() => btn?.classList.remove('is-spinning'), 420);
        return;
      }
      if (event.target.closest('[data-wecom-fill-link]')) {
        linkUrlDraft = 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaWinterMenuSOP';
        linkNameDraft = '冬季锅底出品与摆盘标准 SOP';
        linkError = '';
        renderDialog();
        dialog.querySelector('#wecomLinkNameInput')?.focus();
        return;
      }
      if (event.target.closest('[data-wecom-submit-batch]')) {
        const chosen = remoteCatalog.filter(doc => selectedRemoteIds.has(doc.remoteId));
        if (!chosen.length) return;
        const tasks = chosen.map(buildImportTaskFromDoc);
        const savedTrigger = opener;
        closeDialog(false);
        onImportBatch?.(tasks, {
          section: currentSection,
          parentId: targetFolderId || null,
          destinationLabel: currentDestinationLabel(),
          opener: savedTrigger
        });
      }
    });

    /* Floating prototype controls outside .window for quick design review of all WeCom states */
    let demoBar = null;
    let demoCollapsed = false;
    if (typeof document !== 'undefined' && document.body && typeof document.body.appendChild === 'function') {
      demoBar = document.createElement('div');
      demoBar.className = 'stage-demo-controls wecom-demo-controls';
      demoBar.setAttribute('role', 'group');
      demoBar.setAttribute('aria-label', '企微文档原型状态切换');
      demoBar.hidden = true;
      document.body.appendChild(demoBar);

      demoBar.addEventListener('click', event => {
        if (event.target.closest('[data-wecom-demo-toggle]')) {
          demoCollapsed = !demoCollapsed;
          renderDemoBar();
          demoBar.querySelector('[data-wecom-demo-toggle]')?.focus();
          return;
        }
        const stateBtn = event.target.closest('[data-wecom-demo-state]');
        if (stateBtn) {
          const next = stateBtn.dataset.wecomDemoState;
          setAuthStatus(next, next === 'unbound' ? '' : (auth.botId || 'bot_miaoshou_8842'));
          if (dialog.open) {
            viewMode = modeForCurrentAuth();
            renderDialog();
          }
          renderDemoBar();
          return;
        }
        if (event.target.closest('[data-wecom-demo-mixed]')) {
          /* Preview the mixed importing -> success / skipped / failed floating progress panel */
          if (dialog.open) closeDialog(false);
          const sampleTasks = [
            buildImportTaskFromDoc(remoteCatalog[0]),
            {
              name: '2026Q2 门店巡检 SOP',
              wecomKind: 'doc',
              wecomUrl: 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaACcSOP2026Q2',
              size: 25190,
              outcome: 'skipped',
              reason: '当前资料库已存在该文档'
            },
            buildImportTaskFromDoc(remoteCatalog[7])
          ];
          /* Ensure the first item always demonstrates a clean success even on repeated clicks */
          if (sampleTasks[0].outcome === 'skipped') {
            sampleTasks[0] = {
              name: '华东区门店排班与交接规范（修订版）',
              wecomKind: 'doc',
              wecomUrl: 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaShiftRule' + Date.now(),
              size: 18600,
              content: remoteCatalog[0].content,
              section: currentSection,
              parentId: null,
              wecomAutoSync: true,
              outcome: 'success'
            };
          }
          onImportBatch?.(sampleTasks, {
            section: currentSection,
            parentId: null,
            destinationLabel: getSpaceInfo?.(currentSection)?.label || '烤棠总部资料库',
            opener: null
          });
          return;
        }
        if (event.target.closest('[data-wecom-demo-concurrent]')) {
          if (dialog.open) closeDialog(false);
          const wecomTasks = [
            {
              name: '门店冷链温控每日巡查表',
              wecomKind: 'sheet',
              wecomUrl: 'https://doc.weixin.qq.com/sheet/w3_AQkA8wbaColdChain' + Date.now(),
              size: 19400,
              content: remoteCatalog[4]?.content || '# 门店冷链温控每日巡查表\n',
              section: currentSection,
              parentId: null,
              wecomAutoSync: false,
              outcome: 'success'
            },
            {
              name: '2026Q2 门店巡检 SOP',
              wecomKind: 'doc',
              wecomUrl: 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaACcSOP2026Q2',
              size: 25190,
              outcome: 'skipped',
              reason: '当前资料库已存在该文档'
            }
          ];
          const meta = {
            section: currentSection,
            parentId: null,
            destinationLabel: getSpaceInfo?.(currentSection)?.label || '烤棠总部资料库',
            opener: null
          };
          onImportBatch?.(wecomTasks, meta);
          onConcurrentDemo?.(meta);
        }
      });
    }

    function renderDemoBar() {
      if (!demoBar) return;
      demoBar.classList.toggle('is-collapsed', demoCollapsed);
      const states = [
        ['unbound', '① 未绑定'],
        ['auth_expired', '② 授权已失效'],
        ['authorized', '③ 已授权']
      ];
      demoBar.innerHTML = `
        <div class="stage-demo-header">
          <span class="stage-demo-title">交互演示</span>
          <button type="button" class="stage-demo-toggle" data-wecom-demo-toggle aria-label="${demoCollapsed ? '展开交互演示' : '收起交互演示'}" title="${demoCollapsed ? '展开交互演示' : '收起交互演示'}" aria-expanded="${!demoCollapsed}">
            <svg class="ic stage-demo-minimize-icon" viewBox="0 0 24 24" aria-hidden="true" ${demoCollapsed ? 'hidden' : ''}><path d="M5 12h14"/></svg>
            <svg class="ic stage-demo-expand-icon" viewBox="0 0 24 24" aria-hidden="true" ${demoCollapsed ? '' : 'hidden'}><rect x="4" y="4" width="16" height="16" rx="3"/><path d="m10 8 4 4-4 4"/></svg>
          </button>
        </div>
        <div class="stage-demo-body wecom-demo-body" ${demoCollapsed ? 'hidden' : ''}>
          <div class="wecom-demo-pills" role="group" aria-label="切换企微授权状态">
            ${states.map(([key, label]) => {
              const active = auth.status === key || (key === 'auth_expired' && (auth.status === 'unauthorized' || auth.status === 'credential_expired'));
              return `<button type="button" class="wecom-demo-pill${active ? ' is-active' : ''}" data-wecom-demo-state="${key}" aria-pressed="${active}">${label}</button>`;
            }).join('')}
          </div>
          <span class="wecom-demo-divider" aria-hidden="true"></span>
          <button type="button" class="wecom-demo-action" data-wecom-demo-mixed>混合结果浮层</button>
          <button type="button" class="wecom-demo-action" data-wecom-demo-concurrent>导入上传并行</button>
        </div>`;
    }

    function setDemoContext({ visible, section }) {
      if (section) currentSection = section;
      if (!demoBar) return;
      demoBar.hidden = !visible;
      if (visible) renderDemoBar();
    }

    return {
      openDialog,
      closeDialog,
      isAuthorized,
      isPassivelyExpired,
      shouldShowAlert,
      alertMessage,
      dismissAlertForSession,
      setAuthStatus,
      getAuth: () => ({ ...auth }),
      setDemoContext,
      wecomMenuBadge
    };
  }

  root.CatPawLibraryWeCom = { create, wecomMenuBadge, wecomTypeIcon, remoteCatalog };
})(typeof globalThis !== 'undefined' ? globalThis : window);
