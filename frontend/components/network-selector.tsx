"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ChevronDown, Globe } from 'lucide-react';

interface NetworkSelectorProps {
  currentNetwork: string;
  onNetworkChange: (network: string) => void;
  disabled?: boolean;
}

const HEDERA_NETWORKS = [
  { id: 'mainnet', name: 'Mainnet', description: 'Production network' },
  { id: 'testnet', name: 'Testnet', description: 'Test network' },
  { id: 'previewnet', name: 'Previewnet', description: 'Preview network' },
];

export function NetworkSelector({ currentNetwork, onNetworkChange, disabled = false }: NetworkSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);

  const currentNetworkInfo = HEDERA_NETWORKS.find(n => n.id === currentNetwork) || HEDERA_NETWORKS[1];

  const handleNetworkSelect = (networkId: string) => {
    onNetworkChange(networkId);
    setIsOpen(false);
  };

  return (
    <div className="relative">
      <Button
        variant="outline"
        onClick={() => setIsOpen(!isOpen)}
        disabled={disabled}
        className="flex items-center gap-2 min-w-[140px] justify-between"
      >
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4" />
          <span className="capitalize">{currentNetworkInfo.name}</span>
        </div>
        <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </Button>

      {isOpen && (
        <Card className="absolute top-full mt-2 z-50 min-w-[200px] right-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Select Network</CardTitle>
          </CardHeader>
          <CardContent className="pt-0 space-y-1">
            {HEDERA_NETWORKS.map((network) => (
              <Button
                key={network.id}
                variant={currentNetwork === network.id ? "default" : "ghost"}
                className="w-full justify-start text-left h-auto p-3"
                onClick={() => handleNetworkSelect(network.id)}
              >
                <div>
                  <div className="font-medium">{network.name}</div>
                  <div className="text-xs text-muted-foreground">{network.description}</div>
                </div>
              </Button>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Overlay to close dropdown when clicking outside */}
      {isOpen && (
        <div 
          className="fixed inset-0 z-40" 
          onClick={() => setIsOpen(false)}
        />
      )}
    </div>
  );
}

