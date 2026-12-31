import ArrowUpward from '@mui/icons-material/ArrowUpward';
import Bookmark from '@mui/icons-material/Bookmark';
import BookmarkAddOutlined from '@mui/icons-material/BookmarkAddOutlined';
import BuildOutlined from '@mui/icons-material/BuildOutlined';
import Close from '@mui/icons-material/Close';
import Code from '@mui/icons-material/Code';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import ImageOutlined from '@mui/icons-material/ImageOutlined';
import QrCode from '@mui/icons-material/QrCode';
import Schedule from '@mui/icons-material/Schedule';
import TextFields from '@mui/icons-material/TextFields';

// Replace Iconify's network-backed resolver with local, permissively licensed
// Material icons. Related utilities share an icon where no exact match exists.
export function Icon({ icon, color, fontSize, style, ...props }) {
  const key = typeof icon === 'string' ? icon : '';
  const Glyph = key === 'mdi:bookmark' ? Bookmark
    : key === 'mdi:bookmark-plus-outline' ? BookmarkAddOutlined
    : key === 'mdi:arrow-up' ? ArrowUpward
    : key === 'mdi:close' ? Close
    : /qr-code|qrcode/.test(key) ? QrCode
    : /image|png|crop/.test(key) ? ImageOutlined
    : /pdf|document|file/.test(key) ? DescriptionOutlined
    : /code|json|xml/.test(key) ? Code
    : /calendar|time|schedule|clock/.test(key) ? Schedule
    : /text|string|alphabet/.test(key) ? TextFields : BuildOutlined;
  const title = Glyph === Bookmark ? 'Remove from favorites' : Glyph === BookmarkAddOutlined ? 'Add to favorites'
    : Glyph === Close ? 'Remove from favorites' : undefined;
  const size = typeof fontSize === 'string' && /^\d+$/.test(fontSize) ? Number(fontSize) : fontSize;
  return <Glyph {...props} titleAccess={title} style={{ color, fontSize: size, ...style }} />;
}
