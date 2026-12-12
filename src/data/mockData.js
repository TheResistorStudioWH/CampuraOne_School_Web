import { translateUi } from "../localization.js"
export const schoolInfo = {
  name: translateUi("测试学校"),
  logoText: translateUi("校"),
  adminName: translateUi("管理员"),
}

export const notices = [
  { id: 1, type: 1, title: translateUi("教学楼 A 区今日下午临时停电"), date: '2026-05-28', time: '14:20' },
  { id: 2, type: 0, title: translateUi("图书馆开放时间调整"), date: '2026-05-27', time: '09:30' },
  { id: 3, type: 2, title: translateUi("期末考试安排说明"), date: '2026-05-25', time: '16:45' },
  { id: 4, type: null, title: translateUi("校园地图商户信息已同步更新"), date: '2026-05-24', time: '11:10' },
  { id: 5, type: 0, title: translateUi("本周社团活动场地预约开放"), date: '2026-05-23', time: '18:00' },
]

export const calendarEvents = [
  { id: 1, title: translateUi("春季学期第 13 教学周"), time: '2026-05-25 ~ 2026-05-31' },
  { id: 2, title: translateUi("期末复习周"), time: '2026-06-22 ~ 2026-06-28' },
  { id: 3, title: translateUi("暑假开始"), time: '2026-07-06' },
]

export const dashboardStats = {
  currentOnlineStudents: 1023,
  nextDashboardPlans: [
    translateUi("删除与撤销通知 课表 校历"),
    translateUi("接入学校端真实 API"),
    translateUi("增加操作日志与权限分级"),
  ],
}

export const timetable = {
  name: translateUi("软件技术 2401 班课表"),
  department: translateUi("信息工程学院"),
  className: translateUi("软件技术 2401"),
  uploadDate: '2026-05-21',
  fileType: translateUi("ICS 文件"),
  sourceFileName: translateUi("2班课程表_单周重复.ics"),
  icsText: `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//ChatGPT//Campus Course Schedule//ZH-CN
CALSCALE:GREGORIAN
METHOD:PUBLISH
X-WR-CALNAME:${translateUi("课程表")}
X-WR-TIMEZONE:Asia/Shanghai
BEGIN:VEVENT
UID:bfc8cf53-f397-53e0-89ed-aabdcea5e153@chatgpt.local
DTSTAMP:20260520T144302Z
SUMMARY:${translateUi("大学英语2（崔永琦）")}
DESCRIPTION:课程：${translateUi('大学英语2')}\\n教师：${translateUi('崔永琦')}
DTSTART;TZID=Asia/Shanghai:20260525T083000
DTEND;TZID=Asia/Shanghai:20260525T100500
RRULE:FREQ=WEEKLY;INTERVAL=2;WKST=MO
END:VEVENT
BEGIN:VEVENT
UID:dc01a0cb-2978-52de-b0f1-e87a570cd069@chatgpt.local
DTSTAMP:20260520T144302Z
SUMMARY:${translateUi("HTML5 响应式网页设计（黄菊）")}
DESCRIPTION:课程：${translateUi('HTML5 响应式网页设计')}\\n教师：${translateUi('黄菊')}
DTSTART;TZID=Asia/Shanghai:20260525T140000
DTEND;TZID=Asia/Shanghai:20260525T153500
RRULE:FREQ=WEEKLY;INTERVAL=2;WKST=MO
END:VEVENT
BEGIN:VEVENT
UID:d9d46c68-6646-54df-8344-4ce4920aab3c@chatgpt.local
DTSTAMP:20260520T144302Z
SUMMARY:${translateUi("卓越项目1（黄菊）")}
DESCRIPTION:课程：${translateUi('卓越项目1')}\\n教师：${translateUi('黄菊')}
DTSTART;TZID=Asia/Shanghai:20260526T083000
DTEND;TZID=Asia/Shanghai:20260526T100500
RRULE:FREQ=WEEKLY;INTERVAL=2;WKST=MO
END:VEVENT
BEGIN:VEVENT
UID:b35a938c-2b6c-5dc0-8506-d13c85bb3a1f@chatgpt.local
DTSTAMP:20260520T144302Z
SUMMARY:${translateUi("程序员实战之路（贾永红）")}
DESCRIPTION:课程：${translateUi('程序员实战之路')}\\n教师：${translateUi('贾永红')}
DTSTART;TZID=Asia/Shanghai:20260528T102000
DTEND;TZID=Asia/Shanghai:20260528T115500
RRULE:FREQ=WEEKLY;INTERVAL=2;WKST=MO
END:VEVENT
BEGIN:VEVENT
UID:58b5d0f5-055c-5409-a215-888f726cc519@chatgpt.local
DTSTAMP:20260520T144302Z
SUMMARY:${translateUi("C# 可视化程序设计（黄菊）")}
DESCRIPTION:课程：${translateUi('C# 可视化程序设计')}\\n教师：${translateUi('黄菊')}
DTSTART;TZID=Asia/Shanghai:20260528T140000
DTEND;TZID=Asia/Shanghai:20260528T153500
RRULE:FREQ=WEEKLY;INTERVAL=2;WKST=MO
END:VEVENT
BEGIN:VEVENT
UID:0a36a140-5171-51af-993b-b03d5ff7c1be@chatgpt.local
DTSTAMP:20260520T144302Z
SUMMARY:${translateUi("计算机应用基础（黄菊）")}
DESCRIPTION:课程：${translateUi('计算机应用基础')}\\n教师：${translateUi('黄菊')}
DTSTART;TZID=Asia/Shanghai:20260529T102000
DTEND;TZID=Asia/Shanghai:20260529T115500
RRULE:FREQ=WEEKLY;INTERVAL=2;WKST=MO
END:VEVENT
END:VCALENDAR`,
  backupIcsFiles: [
    {
      name: translateUi("2班课程表_双周重复.ics"),
      description: translateUi("双周重复课程表示例，后续可以用于切换单双周预览。"),
    },
  ],
}

export const ads = [
  {
    id: 1,
    merchant: translateUi("校园咖啡店"),
    promotion: translateUi("第二杯半价"),
    price: 300,
    startDate: '2026-05-20',
    endDate: '2026-06-20',
    duration: translateUi("31 天"),
    adType: translateUi("首页顶部横幅"),
    enabled: true,
    remaining: translateUi("剩余 23 天"),
  },
  {
    id: 2,
    merchant: translateUi("文具便利店"),
    promotion: translateUi("考试周文具套装优惠"),
    price: 180,
    startDate: '2026-05-25',
    endDate: '2026-06-10',
    duration: translateUi("16 天"),
    adType: translateUi("Dashboard 小卡片"),
    enabled: true,
    remaining: translateUi("剩余 13 天"),
  },
  {
    id: 3,
    merchant: translateUi("奶茶小站"),
    promotion: translateUi("新品试饮活动"),
    price: 120,
    startDate: '2026-05-10',
    endDate: '2026-05-24',
    duration: translateUi("14 天"),
    adType: translateUi("促销页推荐位"),
    enabled: false,
    remaining: translateUi("已结束"),
  },
]


export const departmentTargets = [
  {
    id: 'software',
    name: translateUi("信息工程学院"),
    classes: [
      { id: 'software-2401', name: translateUi("软件技术 2401") },
      { id: 'software-2402', name: translateUi("软件技术 2402") },
    ],
  },
  {
    id: 'business',
    name: translateUi("商学院"),
    classes: [
      { id: 'business-2401', name: translateUi("电子商务 2401") },
      { id: 'business-2402', name: translateUi("市场营销 2401") },
    ],
  },
]
