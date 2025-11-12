import React from 'react';
import { useTheme } from '../../contexts/ThemeContext';
import { getLandingComponentStyles, getFeatureGradient } from '../../constants/design-system';

export interface FeatureCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  index: number;
}

export const FeatureCard: React.FC<FeatureCardProps> = ({ icon, title, description, index }) => {
  const { theme } = useTheme();
  const styles = getLandingComponentStyles(theme);
  const iconGradient = getFeatureGradient(index);

  return (
    <div className={styles.featureCard.base}>
      <div className={`${styles.featureCard.icon} ${iconGradient}`}>
        <div className="text-white text-2xl">
          {icon}
        </div>
      </div>
      <h3 className={styles.featureCard.title}>
        {title}
      </h3>
      <p className={styles.featureCard.description}>
        {description}
      </p>
    </div>
  );
};
