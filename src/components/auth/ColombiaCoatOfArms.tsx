import React, { useId } from 'react';

interface ColombiaCoatOfArmsProps {
  className?: string;
  variant?: 'gold' | 'watermark';
}

/**
 * Escudo de Colombia estilizado en trazo heráldico minimalista dorado metálico,
 * diseñado para evocar el estampado en relieve del pasaporte colombiano real.
 */
export const ColombiaCoatOfArms: React.FC<ColombiaCoatOfArmsProps> = ({
  className = 'w-24 h-24',
  variant = 'gold'
}) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `co-gold-${uid}`;
  const shadeId = `co-gold-deep-${uid}`;
  const isWatermark = variant === 'watermark';

  const strokePrimary = isWatermark ? '#8C6E2E' : `url(#${gradId})`;
  const strokeSecondary = isWatermark ? '#8C6E2E' : `url(#${shadeId})`;
  const fillAccent = isWatermark ? 'rgba(140, 110, 46, 0.14)' : `url(#${gradId})`;

  return (
    <svg
      viewBox="0 0 220 230"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Escudo de la República de Colombia"
    >
      <defs>
        <linearGradient id={gradId} x1="28" y1="12" x2="192" y2="215" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FAEAAC" />
          <stop offset="35%" stopColor="#E6C35A" />
          <stop offset="70%" stopColor="#CE9F2B" />
          <stop offset="100%" stopColor="#A67A19" />
        </linearGradient>
        <linearGradient id={shadeId} x1="40" y1="30" x2="180" y2="205" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F3DC8C" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#B8891F" stopOpacity="0.82" />
        </linearGradient>
      </defs>

      {/* Cóndor de los Andes (alas desplegadas y cabeza de perfil) */}
      <g stroke={strokePrimary} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        {/* Ala izquierda */}
        <path
          d="M104 49 C86 38, 58 26, 29 31 C40 42, 49 48, 63 51 C50 53, 39 55, 34 58 C47 63, 62 64, 78 60 C69 66, 61 69, 55 71 C70 73, 86 69, 102 60"
          fill={fillAccent}
          fillOpacity={isWatermark ? 0.12 : 0.2}
        />
        {/* Ala derecha */}
        <path
          d="M116 49 C134 38, 162 26, 191 31 C180 42, 171 48, 157 51 C170 53, 181 55, 186 58 C173 63, 158 64, 142 60 C151 66, 159 69, 165 71 C150 73, 134 69, 118 60"
          fill={fillAccent}
          fillOpacity={isWatermark ? 0.12 : 0.2}
        />
        {/* Cuerpo y collarín del cóndor */}
        <path d="M102 48 C102 35, 106 27, 112 27 C118 27, 121 31, 121 35 C121 39, 117 42, 117 48 C117 57, 114 64, 110 66 C106 64, 102 57, 102 48 Z" fill={fillAccent} fillOpacity={isWatermark ? 0.15 : 0.28} />
        {/* Pico mirando a la derecha + corona de laurel */}
        <path d="M121 32 L127 34 L121 37" />
        <circle cx="129" cy="40" r="5.2" strokeWidth="1.8" strokeDasharray="2 1.8" />
        {/* Plumas de cola sobre el escudo */}
        <path d="M104 64 L100 74 M110 66 L110 75 M116 64 L120 74" strokeWidth="2" />
      </g>

      {/* Cinta ondeante con lema "LIBERTAD Y ORDEN" */}
      <g>
        <path
          d="M52 76 C70 67, 90 67, 110 71 C130 67, 150 67, 168 76 L163 87 C146 79, 128 79, 110 83 C92 79, 74 79, 57 87 Z"
          fill={fillAccent}
          fillOpacity={isWatermark ? 0.12 : 0.18}
          stroke={strokePrimary}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <text
          x="110"
          y="79.5"
          textAnchor="middle"
          fill={isWatermark ? '#8C6E2E' : '#F6E299'}
          fontSize="7.4"
          fontWeight="700"
          fontFamily="Cinzel, Georgia, serif"
          letterSpacing="0.11em"
        >
          LIBERTAD Y ORDEN
        </text>
      </g>

      {/* Cuatro banderas nacionales drapeadas (dos a cada lado) */}
      <g stroke={strokeSecondary} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {/* Asta superior izquierda e inferior izquierda */}
        <path d="M40 94 L72 114 M36 144 L74 152" strokeWidth="1.9" />
        {/* Pliegues bandera izquierda */}
        <path
          d="M44 98 C34 114, 34 134, 48 150 C36 164, 44 184, 68 192 C73 181, 74 166, 68 152 C62 138, 63 118, 68 106 Z"
          fill={fillAccent}
          fillOpacity={isWatermark ? 0.08 : 0.14}
        />
        <path d="M46 118 C52 120, 58 121, 64 120 M45 134 C52 136, 58 136, 65 134 M47 166 C55 168, 62 169, 69 167" strokeWidth="1.35" />

        {/* Asta superior derecha e inferior derecha */}
        <path d="M180 94 L148 114 M184 144 L146 152" strokeWidth="1.9" />
        {/* Pliegues bandera derecha */}
        <path
          d="M176 98 C186 114, 186 134, 172 150 C184 164, 176 184, 152 192 C147 181, 146 166, 152 152 C158 138, 157 118, 152 106 Z"
          fill={fillAccent}
          fillOpacity={isWatermark ? 0.08 : 0.14}
        />
        <path d="M174 118 C168 120, 162 121, 156 120 M175 134 C168 136, 162 136, 155 134 M173 166 C165 168, 158 169, 151 167" strokeWidth="1.35" />
      </g>

      {/* Escudo suizo principal dividido en tres fajas horizontales */}
      <g>
        <path
          d="M68 95 C80 99, 98 99, 110 92 C122 99, 140 99, 152 95 L152 158 C152 184, 134 202, 110 212 C86 202, 68 184, 68 158 Z"
          fill={isWatermark ? 'rgba(140,110,46,0.06)' : 'rgba(42, 10, 20, 0.55)'}
          stroke={strokePrimary}
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        {/* Marco interior fino del escudo */}
        <path
          d="M73 101 C84 104, 99 104, 110 98 C121 104, 136 104, 147 101 L147 157 C147 180, 131 196, 110 205 C89 196, 73 180, 73 157 Z"
          stroke={strokeSecondary}
          strokeWidth="1.2"
          strokeOpacity="0.7"
        />

        {/* Divisiones de las 3 fajas */}
        <line x1="71" y1="133" x2="149" y2="133" stroke={strokePrimary} strokeWidth="2" />
        <line x1="71" y1="166" x2="149" y2="166" stroke={strokePrimary} strokeWidth="2" />

        {/* FAJA SUPERIOR: Granada en el centro + dos cornucopias */}
        <g stroke={strokePrimary} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          {/* Granada */}
          <circle cx="110" cy="117" r="6.8" fill={fillAccent} fillOpacity={isWatermark ? 0.16 : 0.35} />
          <path d="M107 110 L110 105 L113 110" />
          <path d="M106 117 Q110 120 114 117" strokeWidth="1.2" />
          {/* Cornucopia izquierda */}
          <path d="M77 121 C82 111, 90 109, 98 113 C95 119, 90 124, 82 125 Z" fill={fillAccent} fillOpacity={isWatermark ? 0.14 : 0.25} />
          <circle cx="99" cy="119" r="1.4" fill={fillAccent} />
          <circle cx="96" cy="123" r="1.2" fill={fillAccent} />
          {/* Cornucopia derecha */}
          <path d="M143 121 C138 111, 130 109, 122 113 C125 119, 130 124, 138 125 Z" fill={fillAccent} fillOpacity={isWatermark ? 0.14 : 0.25} />
          <circle cx="121" cy="119" r="1.4" fill={fillAccent} />
          <circle cx="124" cy="123" r="1.2" fill={fillAccent} />
        </g>

        {/* FAJA MEDIA: Gorro frigio sobre una lanza */}
        <g stroke={strokePrimary} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <line x1="110" y1="146" x2="110" y2="163" />
          <path
            d="M102 151 C102 142, 108 137, 116 140 C118 142, 117 146, 113 147 C116 149, 117 151, 116 153 L103 153 Z"
            fill={fillAccent}
            fillOpacity={isWatermark ? 0.18 : 0.38}
          />
          {/* Rayos sutiles de libertad */}
          <path d="M90 149 H96 M124 149 H130" strokeWidth="1.2" strokeOpacity="0.6" />
        </g>

        {/* FAJA INFERIOR: Istmo con dos mares y dos navíos con velas */}
        <g stroke={strokePrimary} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          {/* Istmo central */}
          <path d="M84 184 Q110 176 136 184" strokeWidth="2.1" />
          {/* Olas superiores e inferiores */}
          <path d="M79 175 Q87 172 95 175 T111 175 T127 175 T141 175" strokeWidth="1.15" strokeOpacity="0.7" />
          <path d="M87 192 Q98 189 110 192 T133 192" strokeWidth="1.15" strokeOpacity="0.7" />
          {/* Navío superior */}
          <path d="M104 176 L116 176 L114 179 L106 179 Z" fill={fillAccent} fillOpacity="0.35" />
          <path d="M110 168 L110 176 M110 169 L115 174 L110 174 Z" fill={fillAccent} fillOpacity="0.35" />
          {/* Navío inferior */}
          <path d="M104 195 L116 195 L114 198 L106 198 Z" fill={fillAccent} fillOpacity="0.35" />
          <path d="M110 187 L110 195 M110 188 L115 193 L110 193 Z" fill={fillAccent} fillOpacity="0.35" />
        </g>
      </g>

      {/* Ornamento inferior heráldico */}
      <path
        d="M93 215 Q110 223 127 215"
        stroke={strokePrimary}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeOpacity="0.8"
      />
    </svg>
  );
};
