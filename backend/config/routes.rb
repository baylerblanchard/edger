Rails.application.routes.draw do
  post '/auth/login', to: 'authentication#login'
  post '/auth/signup', to: 'authentication#signup'
  resources :service_requests
  resources :reviews, only: [:create]
  resources :payments, only: [:create] do
    collection do
      post :confirm
      post :confirm_in_person
      post :webhook
    end
  end
  resources :conversations, only: [:index, :show, :create]
  resources :messages, only: [:create]
  resources :notifications, only: [:index] do
    member do
      patch :mark_read
    end
  end
  resources :users

  namespace :admin do
    resources :users, only: [:index, :destroy]
    resources :service_requests, only: [:index]
    resources :stats, only: [:index]
  end

  get "up" => "rails/health#show", as: :rails_health_check
end
