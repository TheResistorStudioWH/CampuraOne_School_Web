import campus from '../assets/campus-avatar.webp'

export default function SchoolAvatar({ logo }) {
  return (
    <img
      className="school-avatar"
      src={logo || campus}
      alt=""
      onError={event => {
        const image = event.currentTarget
        if (image.getAttribute('src') !== campus) image.src = campus
      }}
    />
  )
}
