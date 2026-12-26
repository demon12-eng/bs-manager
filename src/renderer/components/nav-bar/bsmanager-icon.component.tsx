import { memo } from "react";
import { useThemeColor } from "renderer/hooks/use-theme-color.hook";
import { motion, Variants } from "framer-motion";
import { useObservable } from "renderer/hooks/use-observable.hook";
import { AudioPlayerService } from "renderer/services/audio-player.service";
import { useService } from "renderer/hooks/use-service.hook";

export const BsManagerIcon = memo(({ className }: { className?: string }) => {

    const audioPlayer = useService(AudioPlayerService);

    const { firstColor, secondColor } = useThemeColor();
    const playing = useObservable(() => audioPlayer.playing$);

    const { bpm } = audioPlayer;

    const transitions: Variants = {
        playing: {
            scale: [1, 1.05, 1],
            transition: { repeat: Infinity, duration: 60 / bpm / 2, repeatDelay: 60 / bpm / 2 },
        },
        idle: {},
    };

    const clickAction = () => {
        if (playing) {
            audioPlayer.pause();
        } else {
            audioPlayer.resume();
        }
    };

    return (
        <motion.div className="cursor-pointer" whileTap={{ rotate: -10 }} variants={transitions} animate={playing && bpm > 0 ? "playing" : "idle"} onClick={clickAction}>
            <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="none" strokeLinecap="round">
                <path d="M72 184 184 56" stroke={firstColor} strokeWidth="20" />
                <path d="M184 184 72 56" stroke={secondColor} strokeWidth="20" />
                <g className="text-gray-800 dark:text-gray-100" stroke="currentColor">
                    <path d="M58 200 80 175M198 200 176 175" strokeWidth="26" />
                    <path d="M60 222H196" strokeWidth="12" />
                </g>
            </svg>
        </motion.div>
    );
});
