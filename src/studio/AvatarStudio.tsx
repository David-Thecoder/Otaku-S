import {useLocale} from '../i18n/Locale';
import React, { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { avatarSpecFor, type DuelAvatarSpec } from '../features/duel/engine';
import { feedbackTap, playSfx } from '../lib/feedback';
import { AVATAR_GROUPS, DuelAvatar } from './DuelAvatar';

interface Props {
  initial: DuelAvatarSpec;
  name: string;
  rankTitle: string;
  onSave: (spec: DuelAvatarSpec) => void;
  onClose: () => void;
  /** 'ceremony' tightens the layout for the in-ceremony dialog. */
  variant?: 'modal' | 'ceremony';
}

/**
 * Avatar customiser shared by the home modal and the victory ceremony.
 * Everything is previewed live on the original SVG avatar; saving is explicit.
 */
export function AvatarStudio({ initial, name, rankTitle, onSave, onClose, variant = 'modal' }: Props) {
  const {t}=useLocale();

  const [draft, setDraft] = useState<DuelAvatarSpec>(initial);
  const randomize = () => {
    playSfx('whoosh');
    setDraft(avatarSpecFor(`random-${Date.now()}-${Math.random()}`));
  };
  const choose = (key: keyof DuelAvatarSpec, index: number) => {
    feedbackTap();
    setDraft(prev => ({ ...prev, [key]: index }));
  };
  return (
    <div className={`jsq-avstudio jsq-avstudio--${variant}`}>
      <div className="jsq-avstudio-preview">
        <div className="jsq-avstudio-stage" key={JSON.stringify(draft)} aria-live="polite">
          <span className="jsq-avstudio-rays" aria-hidden="true" />
          <span className="jsq-avstudio-ring" aria-hidden="true" />
          <DuelAvatar spec={draft} size={166} pose="victory" className="jsq-avstudio-avatar" label={t(`Aperçu de l’avatar de ${name} en pose victoire`)} />
        </div>
        <strong className="jsq-avstudio-name">{name}</strong>
        <small className="jsq-avstudio-rank">{t(rankTitle)} {t("· aperçu en pose victoire")}</small>
        <button type="button" className="jsq-avstudio-random" onClick={randomize}>
          <Ionicons name="shuffle" size={16} color="#171426" />{t("Aléatoire")}</button>
      </div>

      <div className="jsq-avstudio-options">
        {AVATAR_GROUPS.map(group => (
          <div key={group.key} className="jsq-av-group">
            <div className="jsq-av-group-head">
              <span>{t(group.label)}</span>
              <b>{t(group.options[draft[group.key]])}</b>
            </div>
            <div className="jsq-av-opts" role="group" aria-label={t(group.label)}>
              {group.options.map((option, index) => (
                <button
                  type="button"
                  key={t(option)}
                  aria-pressed={draft[group.key] === index}
                  aria-label={t(`${group.label} : ${t(option)}`)}
                  className={`jsq-av-opt${draft[group.key] === index ? ' is-on' : ''}`}
                  onClick={() => choose(group.key, index)}
                >
                  {t(group.colors?.[index] ? (
                    <i className="jsq-av-dot" style={{ background: group.colors[index] }} aria-hidden="true" />
                  ) : (
                    <span className="look-thumb" aria-hidden="true"><DuelAvatar spec={{...draft,[group.key]:index}} size={38} decorative/></span>
                  ))}
                  <span>{t(option)}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="jsq-avstudio-foot">
        <button type="button" className="jsq-avstudio-cancel" onClick={onClose}>{t("Annuler")}</button>
        <button type="button" className="jsq-avstudio-save" onClick={() => onSave(draft)}>
          <Ionicons name="checkmark-circle" size={19} color="#171426" />{t("Enregistrer mon avatar")}</button>
      </div>
    </div>
  );
}
