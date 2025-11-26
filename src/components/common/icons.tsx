
import React from 'react';

export const UploadIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
    </svg>
);



export const SparklesIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 512 512">
        <path fill="currentColor" d="m224 96l16-32l32-16l-32-16l-16-32l-16 32l-32 16l32 16l16 32zM80 160l26.66-53.33L160 80l-53.34-26.67L80 0L53.34 53.33L0 80l53.34 26.67L80 160zm352 128l-26.66 53.33L352 368l53.34 26.67L432 448l26.66-53.33L512 368l-53.34-26.67L432 288zm70.62-193.77L417.77 9.38C411.53 3.12 403.34 0 395.15 0c-8.19 0-16.38 3.12-22.63 9.38L9.38 372.52c-12.5 12.5-12.5 32.76 0 45.25l84.85 84.85c6.25 6.25 14.44 9.37 22.62 9.37c8.19 0 16.38-3.12 22.63-9.37l363.14-363.15c12.5-12.48 12.5-32.75 0-45.24zM359.45 203.46l-50.91-50.91l86.6-86.6l50.91 50.91l-86.6 86.6z" />
    </svg>
);

export const SparklesDiamondIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 0L14.59 8.41L23 11L14.59 13.59L12 22L9.41 13.59L1 11L9.41 8.41L12 0Z" />
    </svg>
);

export const SparklesPhotoIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 14 14">
        <g fill="none">
            <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" d="M7.391 10.677c-.35-.061-.35-.565 0-.626a3.176 3.176 0 0 0 2.556-2.437l.024-.11c.076-.347.57-.349.649-.003l.03.133a3.192 3.192 0 0 0 2.56 2.415c.353.062.353.568 0 .63a3.193 3.193 0 0 0-2.565 2.435l-.025.112c-.08.347-.573.344-.65-.002l-.02-.097a3.176 3.176 0 0 0-2.559-2.45" />
            <path fill="currentColor" d="M7.391 10.677c-.35-.061-.35-.565 0-.626a3.176 3.176 0 0 0 2.556-2.437l.024-.11c.076-.347.57-.349.649-.003l.03.133a3.192 3.192 0 0 0 2.56 2.415c.353.062.353.568 0 .63a3.193 3.193 0 0 0-2.565 2.435l-.025.112c-.08.347-.573.344-.65-.002l-.02-.097a3.176 3.176 0 0 0-2.559-2.45" />
            <path fill="currentColor" fillRule="evenodd" d="M.025 8.798c0 .944.765 1.708 1.708 1.708h3.65a2.113 2.113 0 0 1 .479-1.5H1.775a.25.25 0 0 1-.25-.25V5.84l.203-.036a5.25 5.25 0 0 1 5.12 2.008l.368.487a1.423 1.423 0 0 0 1.022-1.065l.023-.104c.295-1.345 1.593-1.863 2.656-1.548V1.723c0-.943-.765-1.708-1.708-1.708H1.733C.79.015.025.78.025 1.723zm7.857-4.265a1.371 1.371 0 1 0 0-2.742a1.371 1.371 0 0 0 0 2.742" clipRule="evenodd" />
        </g>
    </svg>
);


export const CopyIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
    </svg>
);

export const CheckIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
    </svg>
);

export const ResetIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24">
        <path fill="currentColor" fillRule="evenodd" d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2S2 6.477 2 12s4.477 10 10 10Zm3.935-16.408a.75.75 0 0 1 .467.694v2.715a.75.75 0 0 1-.75.75H13a.75.75 0 0 1-.537-1.274l.762-.78a4.17 4.17 0 0 0-4.224 1.089c-1.668 1.707-1.668 4.483 0 6.19a4.169 4.169 0 0 0 5.998 0a4.394 4.394 0 0 0 1.208-2.472c.058-.418.39-.77.812-.77c.406 0 .742.325.703.729a5.897 5.897 0 0 1-1.65 3.562a5.669 5.669 0 0 1-8.144 0c-2.237-2.29-2.237-5.997 0-8.287a5.666 5.666 0 0 1 6.437-1.208l.75-.768a.75.75 0 0 1 .82-.17Z" clipRule="evenodd" />
    </svg>
);

export const WarningIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
    </svg>
);

export const ArrowsRightLeftIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7l-4 4 4 4m8 0l4-4-4-4" />
    </svg>
);

export const PhotoIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
);

export const DashboardIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 14 14" fill="currentColor">
        <path fillRule="evenodd" clipRule="evenodd" d="M3.295.286A8.6 8.6 0 0 0 1.9.423C1.439.5 1.072.8.824 1.165a2.76 2.76 0 0 0-.443 1.338C.335 3.132.296 3.788.296 4.462s.04 1.33.085 1.958c.037.5.192.97.443 1.338c.248.366.615.666 1.076.742c.433.071.905.137 1.395.137s.962-.066 1.396-.137c.46-.076.827-.376 1.076-.742a2.75 2.75 0 0 0 .442-1.338c.046-.629.085-1.285.085-1.958s-.039-1.33-.085-1.959a2.75 2.75 0 0 0-.442-1.338C5.518.799 5.152.499 4.69.423A8.6 8.6 0 0 0 3.295.286M10.7 13.714c.49 0 .963-.066 1.398-.137c.461-.075.829-.375 1.077-.74c.251-.37.408-.838.444-1.339c.046-.628.086-1.284.086-1.957s-.04-1.329-.086-1.957a2.74 2.74 0 0 0-.444-1.338c-.248-.366-.616-.666-1.077-.741a9 9 0 0 0-1.398-.137c-.491 0-.964.066-1.398.137c-.461.075-.83.375-1.078.74a2.75 2.75 0 0 0-.444 1.339a27 27 0 0 0-.085 1.957c0 .673.04 1.329.085 1.957c.037.5.193.97.444 1.338c.249.366.616.666 1.078.741a9 9 0 0 0 1.398.137m-7.404-3.657c-.463 0-.914.023-1.344.048a2.35 2.35 0 0 0-.949.25c-.254.135-.539.372-.612.737a4 4 0 0 0-.094.794c0 .287.047.559.094.793c.073.365.358.602.612.738c.27.144.603.228.95.249c.43.025.88.048 1.343.048s.914-.023 1.344-.048c.346-.02.679-.105.949-.25c.254-.135.54-.372.613-.737c.047-.234.093-.506.093-.793s-.046-.56-.093-.794c-.074-.365-.359-.602-.613-.738a2.3 2.3 0 0 0-.949-.248c-.43-.026-.88-.049-1.344-.049M10.7 3.942c.464 0 .916-.022 1.347-.047c.346-.02.68-.106.95-.25c.254-.134.54-.372.614-.737a4 4 0 0 0 .094-.794a4 4 0 0 0-.094-.793c-.074-.366-.36-.603-.614-.738a2.35 2.35 0 0 0-.95-.249A23 23 0 0 0 10.7.286c-.464 0-.916.023-1.347.048c-.347.02-.68.105-.95.249c-.255.135-.54.372-.614.738a4 4 0 0 0-.094.793a4 4 0 0 0 .094.794c.074.365.36.603.614.738c.27.143.603.228.95.249c.43.025.883.047 1.347.047" />
    </svg>
);

export const UserIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 12a4 4 0 100-8 4 4 0 000 8zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
    </svg>
);

export const PaintBrushIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.5L16.732 3.732z" />
    </svg>
);

export const EraserIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
);

export const UndoIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v1M3 10L7 6m-4 4l4 4" />
    </svg>
);

export const RedoIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 10H11a8 8 0 00-8 8v1m18-9l-4-4m4 4l-4 4" />
    </svg>
);

export const XMarkIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
);

export const ChatBubbleIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
    </svg>
);

export const QuestionMarkCircleIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 16 16" fill="currentColor">
        <path fillRule="evenodd" d="M8 16A8 8 0 1 0 8 0a8 8 0 0 0 0 16ZM4.927 4.99c-.285.429-.427.853-.427 1.27c0 .203.09.392.27.566c.18.174.4.26.661.26c.443 0 .744-.248.903-.746c.168-.475.373-.835.616-1.08c.243-.244.62-.366 1.134-.366c.439 0 .797.12 1.075.363c.277.242.416.54.416.892a.97.97 0 0 1-.136.502a1.91 1.91 0 0 1-.336.419a14.35 14.35 0 0 1-.648.558c-.34.282-.611.525-.812.73c-.2.205-.362.443-.483.713c-.322 1.245 1.35 1.345 1.736.456c.047-.086.118-.18.213-.284c.096-.103.223-.223.382-.36a41.14 41.14 0 0 0 1.194-1.034c.221-.204.412-.448.573-.73a1.95 1.95 0 0 0 .242-.984c0-.475-.141-.915-.424-1.32c-.282-.406-.682-.726-1.2-.962c-.518-.235-1.115-.353-1.792-.353c-.728 0-1.365.14-1.911.423c-.546.282-.961.637-1.246 1.066Zm2.14 7.08a1 1 0 1 0 2 0a1 1 0 0 0-2 0Z" clipRule="evenodd" />
    </svg>
);

export const PaperAirplaneIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
    </svg>
);

export const ClipboardDocumentIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184" />
    </svg>
);

export const PlusIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.5v15m7.5-7.5h-15" />
    </svg>
);


export const DownloadIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
    </svg>
);

export const AnalyzeLogoIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24">
        <path fill="currentColor" d="M4.626 8.878a7.937 7.937 0 0 1 1.71-2.541a7.92 7.92 0 0 1 2.542-1.71a8.12 8.12 0 0 1 6.13-.041A2.49 2.49 0 0 0 17.5 7C18.886 7 20 5.886 20 4.5S18.886 2 17.5 2c-.689 0-1.312.276-1.763.725c-2.431-.973-5.223-.958-7.635.059c-1.19.5-2.26 1.22-3.18 2.139A9.98 9.98 0 0 0 2 12h2c0-1.086.211-2.136.626-3.122zm14.747 6.244c-.401.952-.977 1.808-1.71 2.541s-1.589 1.309-2.542 1.71a8.12 8.12 0 0 1-6.13.041A2.488 2.488 0 0 0 6.5 17C5.114 17 4 18.114 4 19.5S5.114 22 6.5 22c.689 0 1.312-.276 1.763-.725A9.973 9.973 0 0 0 12 22a9.983 9.983 0 0 0 9.217-6.102A9.992 9.992 0 0 0 22 12h-2a7.993 7.993 0 0 1-.627 3.122z" />
        <path fill="currentColor" d="M12 7.462c-2.502 0-4.538 2.036-4.538 4.538S9.498 16.538 12 16.538c2.502 0 4.538-2.036 4.538-4.538S14.502 7.462 12 7.462z" />
    </svg>
);

export const BrandLogoIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 256 256" fill="none">
        <path d="M217.175 164.025C212.18 175.9 204.919 186.688 195.8 195.788C186.7 204.913 175.907 212.174 164.025 217.163C139.531 227.338 112.028 227.522 87.4001 217.675C87.1529 209.582 83.7615 201.903 77.9456 196.269C72.1298 190.635 64.3473 187.49 56.2501 187.5C38.9252 187.5 25.0002 201.425 25.0002 218.75C25.0002 236.075 38.9252 250 56.2501 250C64.8626 250 72.6501 246.55 78.2876 240.937C108.675 253.1 143.575 252.912 173.725 240.2C188.6 233.95 201.975 224.95 213.475 213.463C225.086 201.847 234.29 188.054 240.558 172.873C245.234 161.548 248.208 149.617 249.402 137.467C250.077 130.6 244.413 125 237.513 125C230.602 125 225.084 130.623 224.242 137.483C223.12 146.634 220.754 155.52 217.175 164.025ZM32.8377 85.9751C37.8502 74.0752 45.0502 63.3752 54.2127 54.2127C63.3751 45.0502 74.0751 37.8502 85.9876 32.8377C110.481 22.6619 137.985 22.4779 162.612 32.3252C162.853 40.4186 166.241 48.0989 172.056 53.7337C177.87 59.3685 185.653 62.5135 193.75 62.5002C211.075 62.5002 225 48.5752 225 31.2502C225 13.9252 211.075 0.000233318 193.75 0.000231803C185.137 0.00023105 177.35 3.45024 171.712 9.06274C156.868 3.07068 141.008 -0.00620401 125 0.000225793C100.418 -0.0472212 76.3703 7.16654 55.8735 20.7362C35.3766 34.3059 19.3441 53.6271 9.78774 76.2752C4.91099 87.8574 1.81947 100.087 0.596897 112.547C-0.0761626 119.407 5.58024 125 12.4728 125C19.3867 125 24.9067 119.365 25.7553 112.504C26.8816 103.397 29.2595 94.4682 32.8377 85.9751Z" fill="currentColor" />
        <path d="M120.801 64.9329C122.232 61.0224 127.764 61.0224 129.194 64.9329L133.469 76.6049C136.821 85.7614 142.129 94.0769 149.024 100.972C155.919 107.867 164.234 113.175 173.391 116.527L185.063 120.801C188.979 122.232 188.979 127.764 185.063 129.194L173.391 133.469C164.234 136.821 155.919 142.129 149.024 149.024C142.129 155.919 136.821 164.234 133.469 173.391L129.194 185.063C127.764 188.979 122.232 188.979 120.801 185.063L116.527 173.391C113.175 164.234 107.867 155.919 100.972 149.024C94.0769 142.129 85.7614 136.821 76.6049 133.469L64.9329 129.194C61.0224 127.764 61.0224 122.232 64.9329 120.801L76.6049 116.527C85.7614 113.175 94.0769 107.867 100.972 100.972C107.867 94.0769 113.175 85.7614 116.527 76.6049L120.801 64.9329Z" fill="currentColor" />
        <rect x="188" y="208.134" width="28.4738" height="67.6004" rx="14.2369" transform="rotate(-45 188 208.134)" fill="currentColor" />
    </svg>
);

export const MergeIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-8 4l4 5m0 0l4-5m-4 5v9m0 0l-4-4m4 4l4-4" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7h6m6 0h6" />
    </svg>
);

export const ChevronDownIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
    </svg>
);

export const TrendingUpIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
        <polyline points="17 6 23 6 23 12" />
    </svg>
);
