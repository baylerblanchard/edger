# Create seed data
puts "Seeding..."

# Clear existing data
Notification.destroy_all
Message.destroy_all
Conversation.destroy_all
Review.destroy_all
ServiceRequest.destroy_all
User.destroy_all

# Create Users
admin = User.create!(
  email: "admin@test.com",
  password: "password",
  role: "admin"
)

homeowner = User.create!(
  email: "homeowner@test.com",
  password: "password",
  role: "homeowner"
)

provider = User.create!(
  email: "provider@test.com",
  password: "password",
  role: "provider",
  venmo_handle: "edger-pro-demo"
)

# Create Service Requests
ServiceRequest.create!(
  user_id: homeowner.id,
  service_type: "mowing",
  status: "pending",
  payment_status: :pending,
  payment_method: "cash",
  yard_size: "medium",
  yard_sqft: 5200,
  address: "123 Maple Ave",
  scheduled_date: Date.today + 1.day,
  price: 60.00
)

ServiceRequest.create!(
  user_id: homeowner.id,
  provider_id: provider.id,
  service_type: "Lawn Mowing, Detail Edging",
  status: "completed",
  payment_status: :pending,
  payment_method: "venmo",
  yard_size: "large",
  yard_sqft: 9400,
  address: "456 Oak Lane",
  scheduled_date: Date.today - 2.days,
  price: 95.00
)

puts "Seeding complete! (admin@test.com / homeowner@test.com / provider@test.com — password: password)"
