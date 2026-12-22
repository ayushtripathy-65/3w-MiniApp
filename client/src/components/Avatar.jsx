import { getAvatarGradient, getInitials } from '../utils/formatTime';

const Avatar = ({ name = 'User', seed = '', size = 40, className = '' }) => {
  const gradient = getAvatarGradient(seed || name);
  const fontSize = Math.max(11, Math.round(size * 0.38));

  return (
    <span
      className={`avatar ${className}`.trim()}
      style={{
        width: size,
        height: size,
        fontSize,
        background: gradient,
      }}
      aria-label={name}
      title={name}
    >
      {getInitials(name)}
    </span>
  );
};

export default Avatar;
