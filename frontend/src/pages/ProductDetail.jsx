import { useEffect, useState, useContext, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Award, Layers, ShieldCheck, Star, Truck } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { addToCart, removeFromCart } from '../redux/cartSlice';
import '../styles/product.css';
import '../styles/productcard.css';

const SIZES = ['M', 'L', 'XL', '2XL'];

const RatingStars = ({ rating, sizeClass = 'size-4' }) => {
  const numeric = Number(rating) || 0;
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => {
        const fillPercent = Math.max(0, Math.min(100, (numeric - i) * 100));
        return (
          <div key={i} className={`relative ${sizeClass}`}>
            <Star className={`${sizeClass} text-[#d1d5db]`} />
            {fillPercent > 0 && (
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ width: `${fillPercent}%` }}
              >
                <Star className={`${sizeClass} text-[#f59e0b] fill-[#f59e0b]`} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

const REVIEW_POOL = [
  {
    author: 'Aarav M.',
    rating: 5,
    title: 'Great fabric and clean fit',
    comment: 'Super comfortable material and holds its shape well after washing. Fits true to size.',
    date: '18 Nov 2026',
  },
  {
    author: 'Priya S.',
    rating: 5,
    title: 'Worth every rupee',
    comment: 'Stitching and finishing feel very premium for the price. Delivery was fast too.',
    date: '12 Nov 2026',
  },
  {
    author: 'Rohan K.',
    rating: 4,
    title: 'Really nice everyday wear',
    comment: 'Color looks just like the photos and fabric is breathable for all-day wear.',
    date: '05 Nov 2026',
  },
  {
    author: 'Sneha P.',
    rating: 5,
    title: 'Loved the quality',
    comment: 'Soft texture, neat collar/seam details, and comfortable regular fit.',
    date: '29 Oct 2026',
  },
];

function getProductHighlights(product) {
  const nameLower = (product?.name || '').toLowerCase();
  const catLower = (product?.category || '').toLowerCase();

  let material = '100% Combed Cotton';
  let sleeve = 'Half Sleeve';
  let collar = 'Crew Neck';

  if (catLower.includes('knit') || nameLower.includes('cardigan') || nameLower.includes('hoodie') || nameLower.includes('sweatshirt')) {
    material = '70% Cotton, 30% Polyester';
    sleeve = 'Long Sleeve';
    collar = nameLower.includes('cardigan') ? 'V-Neck Button Front' : 'Ribbed Neckline';
  } else if (nameLower.includes('polo')) {
    material = '100% Breathable Piqué Cotton';
    collar = 'Polo Collar';
  } else if (nameLower.includes('shirt') || nameLower.includes('oxford')) {
    material = '100% Woven Oxford Cotton';
    sleeve = 'Long Sleeve';
    collar = 'Button-Down Collar';
  } else if (nameLower.includes('henley') || nameLower.includes('long sleeve') || nameLower.includes('breton')) {
    material = '100% Heavyweight Cotton Jersey';
    sleeve = 'Long Sleeve';
    collar = nameLower.includes('henley') ? 'Henley Placket' : 'Boat / Crew Neck';
  }

  return [
    { label: 'Material composition', value: material },
    { label: 'Fit type', value: nameLower.includes('oversized') ? 'Oversized Fit' : 'Regular Fit' },
    { label: 'Sleeve type', value: sleeve },
    { label: 'Collar / Neck style', value: collar },
    { label: 'Length', value: 'Standard Length' },
    { label: 'Country of Origin', value: 'India' },
  ];
}

const ProductDetail = () => {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedSize, setSelectedSize] = useState('M');
  const [customReviews, setCustomReviews] = useState([]);
  const [reviewText, setReviewText] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const { user } = useContext(AuthContext);
  const { showToast } = useToast();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const cartItems = useSelector((state) => state?.cart?.cartItems || []);

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const res = await fetch(`/api/products/${id}`);
        const data = await res.json();
        setProduct(data.product || data);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    fetchProduct();
    setCustomReviews([]);
  }, [id]);

  const cartItem = product
    ? cartItems.find((item) => (item._id || item.productId) === product._id)
    : null;
  const qty = cartItem ? Number(cartItem.qty) || 1 : 0;
  const isOutOfStock = product && typeof product.stock === 'number' && product.stock <= 0;
  const isAtMaxStock = product && typeof product.stock === 'number' && qty >= product.stock;

  const highlights = useMemo(() => getProductHighlights(product), [product]);

  const productReviews = useMemo(() => {
    if (!product) return REVIEW_POOL;
    const seed = (product._id || product.name || '').split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const rotated = REVIEW_POOL.map((_, idx) => REVIEW_POOL[(idx + seed) % REVIEW_POOL.length]);
    return [...customReviews, ...rotated];
  }, [product, customReviews]);

  const averageRating = useMemo(() => {
    if (!productReviews.length) return '4.8';
    const sum = productReviews.reduce((acc, r) => acc + r.rating, 0);
    return (sum / productReviews.length).toFixed(1);
  }, [productReviews]);

  const handleAddToCart = () => {
    if (!user) {
      showToast('Please login or signup to add items to your cart.', 'warning');
      navigate('/login');
      return;
    }

    if (product) {
      if (isOutOfStock) {
        showToast('This product is currently out of stock!', 'error');
        return;
      }

      dispatch(addToCart({
        _id: product._id,
        productId: product._id,
        name: product.name,
        price: product.price,
        imageUrl: product.imageUrl,
        stock: product.stock,
        size: selectedSize,
        qty: 1
      }));
      showToast(`Added (${selectedSize}) to your cart!`, 'success');
    }
  };

  const handleIncrement = () => {
    if (!user) {
      showToast('Please login or signup to add items to your cart.', 'warning');
      navigate('/login');
      return;
    }

    if (isAtMaxStock) {
      showToast(`Cannot add more. Only ${product.stock} items available in stock!`, 'warning');
      return;
    }

    dispatch(addToCart({
      _id: product._id,
      productId: product._id,
      name: product.name,
      price: product.price,
      imageUrl: product.imageUrl,
      stock: product.stock,
      size: selectedSize,
      qty: qty + 1
    }));
  };

  const handleDecrement = () => {
    if (qty <= 1) {
      dispatch(removeFromCart(product._id));
      showToast('Removed from cart.', 'info');
    } else {
      dispatch(addToCart({
        _id: product._id,
        productId: product._id,
        name: product.name,
        price: product.price,
        imageUrl: product.imageUrl,
        stock: product.stock,
        size: selectedSize,
        qty: qty - 1
      }));
    }
  };

  const handleGoToCart = () => {
    navigate('/cart');
  };

  const handleReviewSubmit = (e) => {
    e.preventDefault();
    if (!reviewText.trim()) return;
    setCustomReviews((prev) => [
      {
        author: user?.name || 'Verified Shopper',
        rating: reviewRating,
        title: `Review for ${product.name}`,
        comment: reviewText.trim(),
        date: 'Just now',
      },
      ...prev,
    ]);
    setReviewText('');
    showToast('Thank you for your review!', 'success');
  };

  if (loading) return <div style={{ textAlign: 'center', margin: '100px', color: '#ea580c' }}>Loading Product...</div>;
  if (!product || !product.name) return <div style={{ textAlign: 'center', margin: '100px', color: '#ef4444' }}>Product Not Found</div>;

  return (
    <div className="product-detail-wrapper" style={{ maxWidth: '1200px', margin: '0 auto', padding: '20px' }}>
      {/* Breadcrumb Navigation */}
      <div style={{ color: '#6b7280', marginBottom: '20px', fontSize: '0.95rem' }}>
        <Link to="/" style={{ color: '#ea580c' }}>Home</Link> / <Link to="/shop" style={{ color: '#ea580c' }}>Shop</Link> / {product.category || 'General'} / <span style={{ color: '#111827', fontWeight: '500' }}>{product.name}</span>
      </div>

      <div className="product-detail">
        {/* Left Side: Image */}
        <div className="detail-image-container md:sticky md:top-24 self-start">
          <img src={product.imageUrl} alt={product.name} className="detail-image" />
        </div>

        {/* Right Side: Information Block */}
        <div className="detail-info">
          <h2 style={{ fontSize: '2.4rem', marginBottom: '8px' }}>{product.name}</h2>

          <div className="flex items-center gap-2 text-sm text-[#4b5563] mb-2">
            <RatingStars rating={averageRating} sizeClass="size-4" />
            <span className="font-semibold text-[#111827]">{averageRating}</span>
            <span>({productReviews.length} reviews)</span>
          </div>

          <p className="detail-price" style={{ fontSize: '2.2rem', margin: '10px 0 18px' }}>
            ₹{Number(product.price || 0).toFixed(2)}
          </p>

          {/* Size Selector: M, L, XL, 2XL */}
          <div className="mb-6">
            <p className="text-sm font-semibold text-[#111827] mb-2.5">
              Size: <span className="text-[#ea580c]">{selectedSize}</span>
            </p>
            <div className="flex flex-wrap gap-2.5">
              {SIZES.map((size) => {
                const isSelected = selectedSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={`min-w-[54px] px-4 py-2 rounded-lg text-sm font-semibold border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#ea580c] bg-[#fff7ed] text-[#ea580c] ring-2 ring-[#ea580c]/20'
                        : 'border-[#d1d5db] bg-white text-[#111827] hover:border-[#ea580c]'
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Amazon-style Product Details & Description */}
          <div className="mb-6 border-t border-[#e5e7eb] pt-5 space-y-5">
            <div>
              <h4 className="text-base font-bold text-[#111827] mb-3">Product details</h4>
              <div className="grid grid-cols-1 gap-y-2 text-sm">
                {highlights.map((row) => (
                  <div key={row.label} className="grid grid-cols-[160px_1fr] gap-2">
                    <span className="font-semibold text-[#111827]">{row.label}</span>
                    <span className="text-[#4b5563]">{row.value}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-[#e5e7eb] pt-4">
              <h4 className="text-base font-bold text-[#111827] mb-2">About this item</h4>
              <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#4b5563] leading-relaxed">
                {product.description && <li>{product.description}</li>}
                <li>Crafted for all-day comfort with breathable, pre-shrunk fabric and reinforced stitching.</li>
                <li>Versatile everyday essential that pairs effortlessly with jeans, chinos, or layered outerwear.</li>
                <li>Easy care: machine wash cold with like colors for long-lasting color and shape retention.</li>
              </ul>
            </div>
          </div>

          {/* Cart & Stock Actions */}
          {qty > 0 ? (
            <div className="card-cart-actions" style={{ maxWidth: '420px' }}>
              <div className="card-qty-selector" style={{ padding: '6px' }}>
                <button
                  type="button"
                  onClick={handleDecrement}
                  className="card-qty-btn"
                  style={{ width: '38px', height: '38px' }}
                  aria-label="Decrease quantity"
                >
                  −
                </button>
                <span className="card-qty-value" style={{ fontSize: '1.1rem' }}>{qty}</span>
                <button
                  type="button"
                  onClick={handleIncrement}
                  className="card-qty-btn"
                  style={{ width: '38px', height: '38px' }}
                  disabled={isAtMaxStock}
                  title={isAtMaxStock ? 'Maximum available stock reached' : 'Increase quantity'}
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>
              <button
                type="button"
                onClick={handleGoToCart}
                className="btn btn-go-to-cart"
                style={{ padding: '14px 18px', fontSize: '1rem' }}
              >
                Go to Cart
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
              <button
                type="button"
                onClick={handleAddToCart}
                className="btn"
                style={{ flexGrow: '1', padding: '16px', fontSize: '1.1rem' }}
                disabled={isOutOfStock}
              >
                {isOutOfStock ? 'Out of Stock' : 'Add to Shopping Cart'}
              </button>
            </div>
          )}

          <p style={{ marginTop: '14px', color: !isOutOfStock ? '#059669' : '#ef4444', fontWeight: '600', fontSize: '0.95rem' }}>
            {!isOutOfStock ? `● In Stock (${product.stock} units available)` : `● Temporarily Out of Stock`}
          </p>

          {/* ShopNext Guaranteed Badges (highlighted box) */}
          <div className="mt-6 rounded-xl border border-[#e5e7eb] border-l-4 border-l-[#ea580c] bg-white p-4 sm:p-5 shadow-[0_4px_16px_rgba(0,0,0,0.05)]">
            <div className="mb-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[#111827] flex items-center gap-1.5">
                <ShieldCheck className="size-4 text-[#ea580c]" />
                ShopNext Guaranteed
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="flex flex-col items-center gap-2 rounded-lg bg-[#f9fafb] border border-[#e5e7eb] p-3">
                <div className="size-10 rounded-full bg-[#fff7ed] border border-[#fed7aa] flex items-center justify-center text-[#ea580c]">
                  <Award className="size-5" />
                </div>
                <span className="text-xs font-semibold text-[#111827] leading-tight">
                  Premium Quality
                </span>
              </div>
              <div className="flex flex-col items-center gap-2 rounded-lg bg-[#f9fafb] border border-[#e5e7eb] p-3">
                <div className="size-10 rounded-full bg-[#fff7ed] border border-[#fed7aa] flex items-center justify-center text-[#ea580c]">
                  <Layers className="size-5" />
                </div>
                <span className="text-xs font-semibold text-[#111827] leading-tight">
                  Top Quality Material
                </span>
              </div>
              <div className="flex flex-col items-center gap-2 rounded-lg bg-[#f9fafb] border border-[#e5e7eb] p-3">
                <div className="size-10 rounded-full bg-[#fff7ed] border border-[#fed7aa] flex items-center justify-center text-[#ea580c]">
                  <Truck className="size-5" />
                </div>
                <span className="text-xs font-semibold text-[#111827] leading-tight">
                  Free Delivery
                </span>
              </div>
              <div className="flex flex-col items-center gap-2 rounded-lg bg-[#f9fafb] border border-[#e5e7eb] p-3">
                <div className="size-10 rounded-full bg-[#fff7ed] border border-[#fed7aa] flex items-center justify-center text-[#ea580c]">
                  <ShieldCheck className="size-5" />
                </div>
                <span className="text-xs font-semibold text-[#111827] leading-tight">
                  Secure Transaction
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Product Reviews Section */}
      <section className="mt-10 rounded-2xl border border-[#e5e7eb] bg-white p-6 sm:p-8 shadow-[0_4px_20px_rgba(0,0,0,0.04)]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#e5e7eb] pb-5 mb-6">
          <div>
            <h3 className="text-2xl font-bold text-[#111827] mb-1">Customer Reviews</h3>
            <div className="flex items-center gap-2 text-sm text-[#4b5563]">
              <RatingStars rating={averageRating} sizeClass="size-4" />
              <span className="font-semibold text-[#111827]">{averageRating} out of 5</span>
              <span>· {productReviews.length} global ratings</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Write a Review */}
          <form onSubmit={handleReviewSubmit} className="rounded-xl border border-[#e5e7eb] bg-[#f9fafb] p-5 space-y-3 h-fit">
            <h4 className="text-base font-bold text-[#111827] mb-1">Review this product</h4>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setReviewRating(star)}
                  className="p-0.5 cursor-pointer"
                  aria-label={`Rate ${star} stars`}
                >
                  <Star
                    className={`size-5 ${
                      star <= reviewRating ? 'text-[#f59e0b] fill-[#f59e0b]' : 'text-[#d1d5db]'
                    }`}
                  />
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder={`Share your thoughts about ${product.name}...`}
              className="w-full rounded-lg border border-[#d1d5db] bg-white p-3 text-sm text-[#111827] placeholder-[#9ca3af] outline-none focus:border-[#f97316]"
            />
            <button type="submit" className="btn w-full py-2.5 text-sm">
              Submit Review
            </button>
          </form>

          {/* Reviews List */}
          <div className="lg:col-span-2 space-y-4">
            {productReviews.map((rev, idx) => (
              <div key={idx} className="rounded-xl border border-[#e5e7eb] p-5 bg-white">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="size-8 rounded-full bg-[#fff7ed] text-[#ea580c] text-xs font-bold flex items-center justify-center">
                      {rev.author.slice(0, 2).toUpperCase()}
                    </span>
                    <span className="text-sm font-semibold text-[#111827]">{rev.author}</span>
                    <span className="text-xs text-[#059669] font-medium">Verified Purchase</span>
                  </div>
                  <span className="text-xs text-[#6b7280]">{rev.date}</span>
                </div>
                <div className="flex items-center gap-1 text-[#f59e0b] mb-1.5">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} className="size-3.5 fill-current" />
                  ))}
                  <span className="ml-1.5 text-sm font-bold text-[#111827]">{rev.title}</span>
                </div>
                <p className="text-sm text-[#4b5563] leading-relaxed">{rev.comment}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default ProductDetail;
