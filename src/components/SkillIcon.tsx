import React from 'react';
import {
  Hammer,
  PaintRoller,
  Wrench,
  Zap,
  Trees,
  Sprout,
  HardHat,
} from 'lucide-react';
import { SkillKey } from '../types';

interface SkillIconProps {
  skill: SkillKey;
  className?: string;
}

export const SkillIcon: React.FC<SkillIconProps> = ({ skill, className = 'w-5 h-5' }) => {
  switch (skill) {
    case 'mason':
      return <Hammer className={className} aria-hidden="true" />;
    case 'painter':
      return <PaintRoller className={className} aria-hidden="true" />;
    case 'plumber':
      return <Wrench className={className} aria-hidden="true" />;
    case 'electrician':
      return <Zap className={className} aria-hidden="true" />;
    case 'coconut_climber':
      return <Trees className={className} aria-hidden="true" />;
    case 'farmhand':
      return <Sprout className={className} aria-hidden="true" />;
    case 'helper':
    default:
      return <HardHat className={className} aria-hidden="true" />;
  }
};
