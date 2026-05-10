import { ArrowRight, BrainCircuit, CalendarDays, CheckCircle2, Dumbbell, Mic, FileText, UploadCloud } from "lucide-react";
import { Link } from "react-router-dom";

const featureCards = [
  {
    icon: UploadCloud,
    title: "视频导入",
    text: "上传抖音训练视频和同名 Markdown 文稿，系统自动配对并进入分析流程。"
  },
  {
    icon: BrainCircuit,
    title: "动作理解",
    text: "LLM 从文稿中提取训练部位、强度、步骤要领和注意事项。"
  },
  {
    icon: Mic,
    title: "语音跟练",
    text: "AI 生成教练口令音频，动作提示、次数倒数、节奏引导，跟练不迷茫。"
  }
];

export function HomePage() {
  return (
    <section className="landing-page">
      <header className="marketing-hero marketing-hero-clean">
        <div className="hero-copy">
          <p>AI FITNESS VIDEO PLANNER</p>
          <h1>把抖音视频变为你的私人教练</h1>
          <span>
            导入抖音训练视频和动作文稿，AI 自动分析肌群、生成训练要领、定制每周训练计划，并用语音口令带你跟练。
          </span>
          <div className="hero-actions">
            <Link to="/import" className="primary-action hero-primary">
              <UploadCloud size={20} />
              导入视频
            </Link>
            <Link to="/plan" className="ghost-action">
              生成训练计划
              <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </header>

      <section className="marketing-strip">
        <div>
          <strong>01</strong>
          <span>上传视频</span>
        </div>
        <div>
          <strong>02</strong>
          <span>AI 分析</span>
        </div>
        <div>
          <strong>03</strong>
          <span>语音跟练</span>
        </div>
      </section>

      <section className="feature-grid">
        {featureCards.map((feature) => {
          const Icon = feature.icon;
          return (
            <article className="feature-card" key={feature.title}>
              <Icon size={24} />
              <h2>{feature.title}</h2>
              <p>{feature.text}</p>
            </article>
          );
        })}
      </section>

      <section className="landing-cta">
        <div>
          <p>从第一条视频开始</p>
          <h2>导入抖音健身视频，AI 帮你生成训练计划和语音跟练口令。</h2>
        </div>
        <Link to="/import" className="primary-action">
          <FileText size={18} />
          进入视频导入
        </Link>
      </section>

      <section className="promise-row">
        <span>
          <CheckCircle2 size={16} />
          同名文件自动配对
        </span>
        <span>
          <CheckCircle2 size={16} />
          肌群红色高亮
        </span>
        <span>
          <CheckCircle2 size={16} />
          语音教练口令
        </span>
        <span>
          <Dumbbell size={16} />
          支持直接开始训练
        </span>
      </section>
    </section>
  );
}
