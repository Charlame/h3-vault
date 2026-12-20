import type { VaultManifest } from '../types/vault';

export const DEFAULT_SKILL_CATEGORIES = [
  '光影控制',
  '肤质纹理',
  '镜头景别',
  '角色一致性',
  '风格预设',
  '工作流模板',
];

const assetUrl = (fileName: string) =>
  `${import.meta.env.BASE_URL}src/assets/images/${fileName}`;

export function createSeedVault(): VaultManifest {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    updatedAt: now,
    isSample: true,
    skillCategories: [...DEFAULT_SKILL_CATEGORIES],
    faces: [
      {
        id: 'face-lin',
        name: '林栖 · Lin',
        category: 'character',
        model: 'H3 Image',
        tags: ['清冷', '东亚', '写实', '中画幅'],
        notes: '北窗柔光下五官比例极稳，带轻微雀斑与真实绒毛感，适合做近景特写与角色锚点图。已收录正脸与 3/4 侧颜两张参考。',
        favorite: true,
        images: [
          {
            id: 'img-lin-1',
            fileName: 'lin_front.jpg',
            label: '正面主图',
            isCover: true,
            staticUrl: assetUrl('face_lin_editorial_1797756792565.jpg'),
            source: 'static',
            addedAt: '2026-12-18T09:10:00.000Z',
          },
          {
            id: 'img-lin-2',
            fileName: 'lin_three_quarter.jpg',
            label: '侧颜参考',
            isCover: false,
            staticUrl: assetUrl('face_lin_angle_ref_1797756795110.jpg'),
            source: 'static',
            addedAt: '2026-12-18T09:24:00.000Z',
          },
        ],
        params: {
          prompt:
            'editorial studio portrait of a serene young East Asian woman, early 20s, loose dark hair tucked behind ears, subtle freckles, soft diffused north-window daylight, pale cool-gray seamless backdrop, charcoal knit collar, realistic skin pores, 85mm medium format lens, shallow depth of field, calm expression',
          negativePrompt:
            'airbrushed, plastic skin, wax figure, oversaturated, heavy makeup, extra fingers, deformed ears, watermark, text, blurry eyes',
          seed: '482910374',
          cfg: 4.5,
          steps: 28,
          width: 1024,
          height: 1365,
          sampler: 'euler_ancestral',
          modelVersion: 'Minimax H3 Image v1.0',
        },
        createdAt: '2026-12-18T09:10:00.000Z',
        updatedAt: '2026-12-18T11:40:00.000Z',
      },
      {
        id: 'face-chen',
        name: '周砚 · Chen',
        category: 'character',
        model: 'H3',
        tags: ['骨相', '男模', '纪实', '侧光'],
        notes: '骨相硬朗，下颌线清晰，白 T + 暖灰灰泥墙背景在视频生成里面部漂移率较低。',
        favorite: true,
        images: [
          {
            id: 'img-chen-1',
            fileName: 'chen_studio.jpg',
            label: '正面侧光',
            isCover: true,
            staticUrl: assetUrl('face_chen_monochrome_1797756794295.jpg'),
            source: 'static',
            addedAt: '2026-12-17T14:20:00.000Z',
          },
        ],
        params: {
          prompt:
            'studio headshot portrait of a sharp-featured young East Asian man, mid-20s, textured short black hair, clean white cotton shirt, soft directional side light against warm off-white plaster wall, authentic pores and fine stubble, Leica 50mm f/1.4 documentary portrait, calm neutral gaze',
          negativePrompt:
            'smooth skin, cartoon, 3d render, glossy highlights, dramatic neon, asymmetrical eyes, distorted neck',
          seed: '193044812',
          cfg: 5.0,
          steps: 30,
          width: 1024,
          height: 1365,
          sampler: 'dpmpp_2m_sde',
          modelVersion: 'Minimax H3 Base',
        },
        createdAt: '2026-12-17T14:20:00.000Z',
        updatedAt: '2026-12-17T16:05:00.000Z',
      },
      {
        id: 'face-mira',
        name: '米拉 · Mira',
        category: 'character',
        model: 'H3 Image',
        tags: ['暖调', '光影', '胶片', '欧美'],
        notes: '午后窗格光打在颧骨上的层次很高级，眼神光干净，搭配「暖阳窗影」Skill 几乎稳出大片。',
        favorite: false,
        images: [
          {
            id: 'img-mira-1',
            fileName: 'mira_sunlit.jpg',
            label: '窗光正脸',
            isCover: true,
            staticUrl: assetUrl('face_mira_sunlit_1797756793489.jpg'),
            source: 'static',
            addedAt: '2026-12-15T17:10:00.000Z',
          },
        ],
        params: {
          prompt:
            'minimalist fine-art portrait of a young woman with wavy chestnut hair and hazel eyes, warm late-afternoon sunlight casting geometric window shadows on cheekbone, off-white linen backdrop, ivory turtleneck, unretouched natural complexion, Hasselblad medium format',
          negativePrompt:
            'flat flash lighting, plastic skin, overexposed forehead, lens flare, bad teeth, crooked nose',
          seed: '774128905',
          cfg: 4.0,
          steps: 26,
          width: 1024,
          height: 1365,
          sampler: 'euler',
          modelVersion: 'Minimax H3 Image v1.0',
        },
        createdAt: '2026-12-15T17:10:00.000Z',
        updatedAt: '2026-12-16T08:15:00.000Z',
      },
      {
        id: 'face-sora',
        name: '素拉 · Sora',
        category: 'character',
        model: 'H3 Image',
        tags: ['短发', '画廊', '极简', '冷灰'],
        notes: '齐肩黑直发轮廓利落，表情克制，适合做时装型录、美妆素颜感与极简产品配角。',
        favorite: true,
        images: [
          {
            id: 'img-sora-1',
            fileName: 'sora_minimal.jpg',
            label: '素颜棚拍',
            isCover: true,
            staticUrl: assetUrl('face_sora_minimal_1797756794709.jpg'),
            source: 'static',
            addedAt: '2026-12-14T10:30:00.000Z',
          },
        ],
        params: {
          prompt:
            'clean minimalist beauty editorial portrait of a young East Asian woman, sleek shoulder-length bob haircut, composed expression, soft overcast daylight, pure light alabaster background, delicate silver stud earrings, slate-gray mock neck, analog 120mm film look',
          negativePrompt:
            'heavy eyeshadow, harsh contour, anime, cg gloss, messy hair clumps, duplicated jewelry',
          seed: '620815439',
          cfg: 4.2,
          steps: 28,
          width: 1024,
          height: 1365,
          sampler: 'euler_ancestral',
          modelVersion: 'Minimax H3 Image v1.0',
        },
        createdAt: '2026-12-14T10:30:00.000Z',
        updatedAt: '2026-12-14T12:00:00.000Z',
      },
      {
        id: 'scene-atelier',
        name: '北窗画室 · Atelier',
        category: 'scene',
        model: 'H3 Image',
        tags: ['室内', '自然光', '极简', '建筑'],
        notes: '挑高北窗搭配浅米色灰泥墙面与洞石地面，适合作为角色定妆与时装镜头的统一环境底图。',
        favorite: true,
        images: [
          {
            id: 'img-scene-atelier-1',
            fileName: 'atelier_north_window.jpg',
            label: '画室全景',
            isCover: true,
            staticUrl: assetUrl('scene_atelier_interior_1797766389510.jpg'),
            source: 'static',
            addedAt: '2026-12-16T15:00:00.000Z',
          },
        ],
        params: {
          prompt:
            'minimalist architectural interior of a quiet art gallery atelier, tall north-facing steel window casting soft diffused daylight across pale warm plaster walls and honed travertine floor, sculptural linen armchair and ceramic vessel in the corner, serene muted cream and stone palette, medium format film photography, zero people',
          negativePrompt:
            'cluttered, bright neon, harsh shadows, oversaturated, cgi gloss, text, watermark, people',
          seed: '309551284',
          cfg: 4.5,
          steps: 28,
          width: 1024,
          height: 1365,
          sampler: 'euler_ancestral',
          modelVersion: 'Minimax H3 Image v1.0',
        },
        createdAt: '2026-12-16T15:00:00.000Z',
        updatedAt: '2026-12-18T10:00:00.000Z',
      },
      {
        id: 'other-pose-turn',
        name: '侧身转身 · Pose Ref',
        category: 'other',
        model: 'H3',
        tags: ['姿势', '动态', '光影', '肢体'],
        notes: '清晰的肩颈与四肢舒展动态，炭灰针织服折痕明确，适合做视频动作引导与构图姿态参考。',
        favorite: false,
        images: [
          {
            id: 'img-other-pose-1',
            fileName: 'pose_mid_turn.jpg',
            label: '转身姿态',
            isCover: true,
            staticUrl: assetUrl('other_editorial_pose_1797766388060.jpg'),
            source: 'static',
            addedAt: '2026-12-15T11:20:00.000Z',
          },
        ],
        params: {
          prompt:
            'minimalist studio pose reference photograph, full-body dancer in charcoal knitwear mid-turn against smooth pale stone wall, soft directional side daylight highlighting clear limb proportions and fabric drape, muted alabaster and slate palette, analog medium format film',
          negativePrompt:
            'blurry limbs, extra arms, distorted hands, harsh flash, cluttered background, watermark',
          seed: '842907611',
          cfg: 4.2,
          steps: 26,
          width: 1024,
          height: 1365,
          sampler: 'dpmpp_2m_sde',
          modelVersion: 'Minimax H3 Base',
        },
        createdAt: '2026-12-15T11:20:00.000Z',
        updatedAt: '2026-12-17T09:40:00.000Z',
      },
    ],
    skills: [
      {
        id: 'skill-natural-skin',
        name: '去 AI 蜡感肤质',
        category: '肤质纹理',
        model: '通用',
        tags: ['皮肤', '写实', '微距'],
        content: `Render {subject} with authentic, unretouched human skin: subtle visible pores around cheeks and nose, fine vellus hair catching soft side light, delicate under-eye texture, and natural tonal variation. Keep specular sheen muted and organic rather than glossy or plastic. Shot with {lens} on medium format film stock, fine subtle grain.`,
        notes: '抑制 H3 默认偏磨皮的高光感，推荐放在 Prompt 后半段；若画面出现过度雀斑可删掉 freckles 相关词。',
        favorite: true,
        createdAt: '2026-12-16T09:00:00.000Z',
        updatedAt: '2026-12-18T10:15:00.000Z',
      },
      {
        id: 'skill-north-window',
        name: '北窗柔光画廊棚',
        category: '光影控制',
        model: 'H3 Image',
        tags: ['棚拍', '柔光', '低反差'],
        content: `Illuminate {subject} solely with large diffused north-facing window daylight positioned 45 degrees off-camera. Seamless {backdrop} matte backdrop with gentle light falloff, soft open shadows under the jawline, crisp natural catchlights in the eyes. Neutral daylight color balance, zero artificial rim light, editorial gallery monograph aesthetic.`,
        notes: '非常适合抽卡定妆照与三视图，{backdrop} 常用 pale cool-gray 或 warm alabaster。',
        favorite: true,
        createdAt: '2026-12-14T15:20:00.000Z',
        updatedAt: '2026-12-17T21:00:00.000Z',
      },
      {
        id: 'skill-face-lock',
        name: '角色多角度锁脸',
        category: '角色一致性',
        model: 'H3',
        tags: ['一致性', '三视图', '锚点'],
        content: `Maintain exact facial identity of {subject} from reference: preserve bone structure, eye spacing, brow arch, nose bridge contour, lip thickness, and hairline geometry across {angle}. Keep neutral relaxed expression, even soft studio lighting, plain matte background, zero stylized distortion, consistent clothing collar and hair parting.`,
        notes: '生成侧颜/45 度参考图时使用，{angle} 可填 three-quarter profile / side profile / slight low angle。',
        favorite: true,
        createdAt: '2026-12-13T18:00:00.000Z',
        updatedAt: '2026-12-18T08:40:00.000Z',
      },
      {
        id: 'skill-golden-slit',
        name: '午后百叶窗影',
        category: '光影控制',
        model: 'H3 Image',
        tags: ['暖调', '氛围', '电影感'],
        content: `Warm late-afternoon sunlight streaming through a tall window off-frame, casting soft geometric shadow bands across {subject} and the textured linen wall behind. Preserve subtle golden skin bounce light, deep yet detailed shadow side, natural dustless atmosphere, 50mm prime lens documentary mood.`,
        notes: '搭配暖调发色或浅色针织衫效果最好，CFG 建议压到 3.8–4.5 避免过曝。',
        favorite: false,
        createdAt: '2026-12-12T11:10:00.000Z',
        updatedAt: '2026-12-15T16:50:00.000Z',
      },
      {
        id: 'skill-editorial-framing',
        name: '85mm 人像构图模板',
        category: '镜头景别',
        model: '通用',
        tags: ['构图', '人像', '景深'],
        content: `Head-and-shoulders vertical editorial framing (3:4 aspect ratio) of {subject}, eyes positioned on the upper third line, shoulders slightly angled while gaze meets the lens calmly. Shot on 85mm f/2 lens, creamy background separation while keeping eyelashes, iris texture, and collar weave tack-sharp. Minimal negative space above head.`,
        notes: '做画册封面或头像卡统一构图很好用。',
        favorite: false,
        createdAt: '2026-12-11T14:00:00.000Z',
        updatedAt: '2026-12-14T19:20:00.000Z',
      },
    ],
    scripts: [
      {
        id: 'script-ep01-gallery',
        fileName: 'ep01_window_scene.md',
        title: '第一幕 · 北窗画廊定妆',
        content: `# 第一幕 · 北窗画廊定妆

## 镜头 01 — 远景建立
清晨微冷的自然光从左侧落地窗铺入空旷的浅灰水泥画廊，空气里有细微浮尘。

## 镜头 02 — 近景特写
林栖背对窗台缓缓侧身，发丝被柔光勾出淡淡轮廓，眼神安静地望向镜头。

- 光影：北窗散射日光，低反差，肤色中性偏暖
- 镜头：85mm f/2，浅景深，背景虚化但保留墙面肌理
- 备注：可直接复制本段配合「北窗柔光画廊棚」Skill 使用`,
        notes: '适用角色「林栖 · Lin」，建议搭配北窗画室场景底图使用。',
        favorite: true,
        createdAt: '2026-12-18T10:00:00.000Z',
        updatedAt: '2026-12-18T12:30:00.000Z',
      },
      {
        id: 'script-prompt-draft',
        fileName: 'street_rain_prompt.md',
        title: '雨夜街拍提示词草稿',
        content: `# 雨夜街拍提示词草稿

cinematic night street portrait after rain, wet asphalt reflecting soft tungsten shop signs, young woman holding a transparent umbrella, slight motion blur on distant passing cars, 50mm film grain, natural skin texture, moody desaturated shadows, realistic droplets on coat shoulders`,
        favorite: false,
        createdAt: '2026-12-17T19:15:00.000Z',
        updatedAt: '2026-12-17T19:15:00.000Z',
      },
    ],
    pairings: [
      {
        id: 'pair-1',
        name: '林栖 · 画册定妆组合',
        faceId: 'face-lin',
        skillIds: ['skill-north-window', 'skill-natural-skin'],
        notes: '出片最稳的一套组合，正脸和侧颜都能保持毛孔与光影一致。',
        favorite: true,
        createdAt: '2026-12-18T11:45:00.000Z',
        updatedAt: '2026-12-18T11:45:00.000Z',
      },
      {
        id: 'pair-2',
        name: '林栖 · 侧颜拓展模板',
        faceId: 'face-lin',
        skillIds: ['skill-face-lock'],
        notes: '补多角度参考图直接复制，记得把 {angle} 改成需要的视角。',
        favorite: true,
        createdAt: '2026-12-18T12:10:00.000Z',
        updatedAt: '2026-12-18T12:10:00.000Z',
      },
      {
        id: 'pair-3',
        name: '米拉 · 午后胶片窗影',
        faceId: 'face-mira',
        skillIds: ['skill-golden-slit', 'skill-editorial-framing'],
        notes: '暖光氛围感强，适合做情绪人像或视觉提案主图。',
        favorite: false,
        createdAt: '2026-12-16T09:00:00.000Z',
        updatedAt: '2026-12-16T09:00:00.000Z',
      },
    ],
  };
}
