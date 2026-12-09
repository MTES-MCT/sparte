module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/frontend/scripts'],
  testMatch: [
    '**/__tests__/**/*.+(ts|tsx|js)',
    '**/?(*.)+(spec|test).+(ts|tsx|js)'
  ],
  transform: {
    '^.+\\.(ts|tsx)$': 'ts-jest',
  },
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
  moduleNameMapper: {
    '^@components/(.*)$': '<rootDir>/frontend/scripts/components/$1',
    '^@services/(.*)$': '<rootDir>/frontend/scripts/services/$1',
    '^@utils/(.*)$': '<rootDir>/frontend/scripts/utils/$1',
    '^@hooks/(.*)$': '<rootDir>/frontend/scripts/hooks/$1',
    '^@store/(.*)$': '<rootDir>/frontend/scripts/store/$1',
    '^@theme$': '<rootDir>/frontend/scripts/theme/index.ts',
    '^@theme/(.*)$': '<rootDir>/frontend/scripts/theme/$1',
    '^@animations/(.*)$': '<rootDir>/frontend/assets/animations/$1',
    '^@images/(.*)$': '<rootDir>/frontend/images/$1',
    '\\.(css|less|scss|sass)$': 'identity-obj-proxy',
    // Module ES seulement, que Jest ne sait pas lire : les tests n'ont pas besoin de ses fonds de carte
    '^carte-facile$': '<rootDir>/frontend/scripts/__mocks__/carteFacile.ts',
  },
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/e2e/'],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  collectCoverageFrom: [
    'frontend/scripts/**/*.{ts,tsx}',
    '!frontend/scripts/**/*.d.ts',
    '!frontend/scripts/**/*.test.{ts,tsx}',
    '!frontend/scripts/**/*.spec.{ts,tsx}',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],
};
