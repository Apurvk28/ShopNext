import { useEffect, useState, useContext } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { AuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { addToCart, removeFromCart } from '../redux/cartSlice';
import '../styles/product.css';
import '../styles/productcard.css';

const ProductDetail = () => {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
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
  }, [id]);

  const cartItem = product
    ? cartItems.find((item) => (item._id || item.productId) === product._id)
    : null;
  const qty = cartItem ? Number(cartItem.qty) || 1 : 0;
  const isOutOfStock = product && typeof product.stock === 'number' && product.stock <= 0;
  const isAtMaxStock = product && typeof product.stock === 'number' && qty >= product.stock;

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
        qty: 1
      }));
      showToast('Successfully added to your cart!', 'success');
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
        qty: qty - 1
      }));
    }
  };

  const handleGoToCart = () => {
    navigate('/cart');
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
        <div className="detail-image-container">
          <img src={product.imageUrl} alt={product.name} className="detail-image" />
        </div>

        {/* Right Side: Information Block */}
        <div className="detail-info">
          
          <h2 style={{ fontSize: '2.8rem', marginBottom: '10px' }}>{product.name}</h2>

          <p className="detail-price" style={{ fontSize: '2.5rem', margin: '15px 0' }}>₹{Number(product.price || 0).toFixed(2)}</p>

          {/* Description */}
          <div style={{ marginBottom: '25px' }}>
            <h4 style={{ color: '#111827', marginBottom: '10px' }}>Product Description</h4>
            <p style={{ color: '#4b5563', lineHeight: '1.8' }}>{product.description}</p>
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
                style={{ flexGrow: '1', padding: '18px', fontSize: '1.2rem' }}
                disabled={isOutOfStock}
              >
                {isOutOfStock ? 'Out of Stock' : 'Add to Shopping Cart'}
              </button>
            </div>
          )}
          
          <p style={{ marginTop: '20px', color: (typeof product.stock === 'number' && product.stock > 0) ? '#059669' : '#ef4444', fontWeight: '600' }}>
            {typeof product.stock === 'number' && product.stock > 0 ? `● In Stock (${product.stock} units available)` : `● Temporarily Out of Stock`}
          </p>

        </div>
      </div>
    </div>
  );
};

export default ProductDetail;
